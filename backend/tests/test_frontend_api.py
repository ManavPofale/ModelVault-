import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession


@pytest.mark.asyncio
async def test_frontend_api_contract_endpoints(client: AsyncClient, db_session: AsyncSession):
    # 1. Run complete analysis pipeline first to populate DB
    run_resp = await client.post("/api/v1/analysis/run")
    assert run_resp.status_code == 200

    # 2. GET /api/v1/dashboard/summary
    summary_resp = await client.get("/api/v1/dashboard/summary")
    assert summary_resp.status_code == 200
    summary_data = summary_resp.json()
    assert summary_data["total_models"] == 3
    assert summary_data["total_users"] == 3
    assert summary_data["total_events"] == 9
    assert summary_data["suspicious_events"] == 9
    assert summary_data["unreviewed_incidents"] == 9
    assert summary_data["exfiltration_suspected_events"] >= 1
    assert summary_data["dataset_window_start"] is not None
    assert summary_data["dataset_window_end"] is not None
    assert summary_data["dataset_window_start"] <= summary_data["dataset_window_end"]
    assert len(summary_data["top_suspicious_events"]) == 3
    assert summary_data["top_suspicious_events"][0]["severity"] in ["CRITICAL", "HIGH", "MEDIUM", "LOW"]

    # Verify PATCH /api/v1/suspicious-events/{id}/review updates summary count
    patch_resp = await client.patch("/api/v1/suspicious-events/s3-evt-302/review", json={"reviewed": True})
    assert patch_resp.status_code == 200
    assert patch_resp.json()["reviewed"] is True
    summary_after = (await client.get("/api/v1/dashboard/summary")).json()
    assert summary_after["unreviewed_incidents"] == 8
    reviewed_list = (await client.get("/api/v1/suspicious-events?reviewed=true")).json()
    assert len(reviewed_list) == 1
    assert reviewed_list[0]["event_id"] == "s3-evt-302"
    assert reviewed_list[0]["source"] == "S3"

    # Verify PATCH /api/v1/suspicious-events/{id}/triage (assign_to + reviewed + validation)
    triage_resp = await client.patch(
        "/api/v1/suspicious-events/mdl-evt-402/triage",
        json={"reviewed": True, "assigned_to": "  alice.security  "}
    )
    assert triage_resp.status_code == 200
    assert triage_resp.json()["reviewed"] is True
    assert triage_resp.json()["assigned_to"] == "alice.security"
    assert (await client.get("/api/v1/dashboard/summary")).json()["unreviewed_incidents"] == 7

    # Unassign & revert reviewed
    clear_resp = await client.patch(
        "/api/v1/suspicious-events/mdl-evt-402/triage",
        json={"reviewed": False, "assigned_to": None}
    )
    assert clear_resp.status_code == 200
    assert clear_resp.json()["reviewed"] is False
    assert clear_resp.json()["assigned_to"] is None
    assert (await client.get("/api/v1/dashboard/summary")).json()["unreviewed_incidents"] == 8

    # Empty or whitespace-only triage update fails validation (422)
    bad_triage = await client.patch("/api/v1/suspicious-events/mdl-evt-402/triage", json={})
    assert bad_triage.status_code == 422
    blank_assign = await client.patch("/api/v1/suspicious-events/mdl-evt-402/triage", json={"assigned_to": "   "})
    assert blank_assign.status_code == 422

    # Verify rank-based severity sorting (CRITICAL > HIGH > MEDIUM > LOW, not alphabetical)
    rank_map = {"CRITICAL": 4, "HIGH": 3, "MEDIUM": 2, "LOW": 1}
    sev_desc = (await client.get("/api/v1/suspicious-events?sort_by=severity&sort_order=desc")).json()
    ranks_desc = [rank_map[item["severity"]] for item in sev_desc]
    assert ranks_desc == sorted(ranks_desc, reverse=True)

    sev_asc = (await client.get("/api/v1/suspicious-events?sort_by=severity&sort_order=asc")).json()
    ranks_asc = [rank_map[item["severity"]] for item in sev_asc]
    assert ranks_asc == sorted(ranks_asc)

    # 3. GET /api/v1/dashboard/top-suspicious
    top_dash_resp = await client.get("/api/v1/dashboard/top-suspicious")
    assert top_dash_resp.status_code == 200
    assert len(top_dash_resp.json()) == 3

    # 4. GET /api/v1/models & GET /api/v1/models/{id} & investigation
    models_resp = await client.get("/api/v1/models")
    assert models_resp.status_code == 200
    assert len(models_resp.json()) == 3

    model_detail_resp = await client.get("/api/v1/models/mdl-llm-01")
    assert model_detail_resp.status_code == 200
    assert model_detail_resp.json()["model_id"] == "mdl-llm-01"

    model_inv_resp = await client.get("/api/v1/models/mdl-llm-01/investigation")
    assert model_inv_resp.status_code == 200
    assert model_inv_resp.json()["target_id"] == "mdl-llm-01"

    # 5. GET /api/v1/users & GET /api/v1/users/{id}/investigation
    users_resp = await client.get("/api/v1/users")
    assert users_resp.status_code == 200
    assert len(users_resp.json()) == 3

    user_inv_resp = await client.get("/api/v1/users/usr-003/investigation")
    assert user_inv_resp.status_code == 200
    assert user_inv_resp.json()["target_id"] == "usr-003"

    # 6. GET /api/v1/events & GET /api/v1/events/{id}
    events_resp = await client.get("/api/v1/events?source=S3")
    assert events_resp.status_code == 200
    assert len(events_resp.json()) == 2

    event_detail_resp = await client.get("/api/v1/events/s3-evt-302")
    assert event_detail_resp.status_code == 200
    assert event_detail_resp.json()["event_id"] == "s3-evt-302"

    # 7. GET /api/v1/anomalies & GET /api/v1/anomalies/top
    anom_resp = await client.get("/api/v1/anomalies")
    assert anom_resp.status_code == 200
    assert isinstance(anom_resp.json(), list)

    top_anom_resp = await client.get("/api/v1/anomalies/top?limit=3")
    assert top_anom_resp.status_code == 200
    assert isinstance(top_anom_resp.json(), list)

    # 8. GET /api/v1/suspicious-events & GET /api/v1/suspicious-events/{id}
    se_resp = await client.get("/api/v1/suspicious-events?severity=CRITICAL")
    assert se_resp.status_code == 200
    assert len(se_resp.json()) >= 1

    se_detail_resp = await client.get("/api/v1/suspicious-events/s3-evt-302")
    assert se_detail_resp.status_code == 200
    assert se_detail_resp.json()["event_id"] == "s3-evt-302"

    # 9. GET /api/v1/investigations/event/{id}, model/{id}, user/{id}
    inv_evt_resp = await client.get("/api/v1/investigations/event/s3-evt-302")
    assert inv_evt_resp.status_code == 200

    inv_mdl_resp = await client.get("/api/v1/investigations/model/mdl-llm-01")
    assert inv_mdl_resp.status_code == 200

    inv_usr_resp = await client.get("/api/v1/investigations/user/usr-003")
    assert inv_usr_resp.status_code == 200
