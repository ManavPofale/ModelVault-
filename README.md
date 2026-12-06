# ModelVault - ML Model Access Anomaly Detection & SOC Triage Platform

ModelVault helps security analysts investigate suspicious access to machine learning models following an identity compromise by ingesting cloud and model-access logs, reconciling cross-source timestamps, running unsupervised Isolation Forest anomaly detection, correlating identity timelines, and assessing model-weight exfiltration risk.

---

## Screenshots

> Add screenshots to `docs/screenshots/` before publishing (`dashboard.png` and `incident-table.png`).

### SOC Overview Dashboard
![ModelVault SOC Dashboard](docs/screenshots/dashboard.png)

### Incident Triage & Evidence Table
![ModelVault Incident Table](docs/screenshots/incident-table.png)

---

## How It Works

ModelVault processes security telemetry end-to-end through a 5-stage analysis pipeline (`backend/app/analysis/pipeline.py`):

1. **Multi-Source Log Ingestion (`backend/app/ingestion/service.py`)**: Loads user identities, ML model metadata, and raw IAM, EC2, S3, and model-access logs from `data/` into normalized event records (`NormalizedEvent`) with raw-log lineage (`RawLog` / `DataLineage`).
2. **Timestamp Reconciliation (`backend/app/reconciliation/engine.py`)**: Normalizes naive, offset-aware, and malformed raw timestamps to UTC and deterministically aligns cross-source events without mutating the original raw timestamps.
3. **Isolation Forest Anomaly Detection (`backend/app/ml/anomaly_detector.py`, `training.py`)**: Engineers behavioral features per event/user/model and trains an unsupervised `IsolationForest` (`n_estimators=100`, `contamination=0.33`), Min-Max normalizing raw scores into `[0.0, 1.0]` with a quantile anomaly threshold.
4. **Cross-Source Correlation (`backend/app/correlation/engine.py`)**: Links IAM authentication anomalies, compute pivots, S3 artifact reads, and model endpoint activity across matching user IDs, usernames, model IDs, and source IPs into chronological investigation timelines (`GET /api/v1/investigations/identity/{user_id}/timeline`).
5. **Exfiltration Assessment & Incident Synthesis (`backend/app/exfiltration/detector.py`)**: Flags likely weight exfiltration (`.bin`, `.safetensors`, `.pt`, `.onnx`, `.pth`, `.h5`, `.ckpt`, `.bin.gz`, or large transfers `> 100 MB`), computes composite `0–100` risk scores and severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`), and stores triageable `SuspiciousEvent` incidents for the SOC dashboard.

---

## Architecture & Component Overview

```
ModelVault/
├── backend/                # FastAPI Backend & ML Analytics Service
│   ├── app/
│   │   ├── api/            # API v1 REST Endpoints
│   │   ├── core/           # Database, Logging, Configuration
│   │   ├── crud/           # Async SQLAlchemy CRUD operations
│   │   ├── models/         # SQLAlchemy ORM Data Models
│   │   ├── schemas/        # Pydantic Schemas & Contracts
│   │   ├── ingestion/      # Multi-Source Ingestion & Evidence Preservation
│   │   ├── reconciliation/ # Deterministic Timestamp Reconciliation Engine
│   │   ├── ml/             # Feature Engineering & Isolation Forest Detector
│   │   ├── correlation/    # Cross-Source Incident Correlation Engine
│   │   ├── exfiltration/   # Model-Weight Exfiltration Assessment
│   │   ├── analysis/       # Complete End-to-End Analysis Pipeline Service
│   │   └── main.py         # Application Entrypoint
│   ├── alembic/            # Database Migrations
│   ├── tests/              # Full Test Suite (pytest-asyncio)
│   ├── Dockerfile          # Multi-Stage Dockerfile (Non-Root User)
│   ├── docker-compose.yml  # Local Container Orchestration with PostgreSQL
│   └── docker-entrypoint.sh # Container Bootstrap (Migrations & Startup)
├── frontend/               # React SOC Security Dashboard (Tailwind, Lucide, Vite)
├── data/                   # Organizer-provided hackathon datasets (see note below)
├── terraform/              # Production-style AWS IaC (ECS Fargate, RDS, S3, ALB, CloudFront)
├── .github/workflows/      # GitHub Actions CI/CD Pipeline
└── docs/                   # Technical Documentation, Audits & Screenshots
```

### Datasets (`data/`)

> **Note:** The JSON and CSV files under `data/` (`iam_logs.json`, `ec2_logs.json`, `s3_logs.json`, `model_access_logs.json`, `normalized_events.csv`, `models.json`, and `users.json`) are **organizer-provided hackathon datasets** used for deterministic ingestion, pipeline verification, and demonstration.

---

## Quickstart: Local Docker Deployment

Start PostgreSQL and the ModelVault API container from the `backend/` directory (or use the root `docker-compose.yml`):

```bash
cd backend
docker-compose up --build -d
```

### Automatic Bootstrap Sequence
When the container starts (`backend/docker-entrypoint.sh`):
1. Waits for PostgreSQL readiness.
2. Applies database migrations (`alembic upgrade head`).
3. Loads dataset files from `data/` when available (`AUTO_INGEST_ON_STARTUP=true`).
4. Starts the Uvicorn ASGI server at `http://localhost:8000`.

### Local Development Servers (Without Docker)
- **Backend**: From `backend/`, run `python seed.py` and then `python -m uvicorn app.main:app --host 0.0.0.0 --port 8000`.
- **Frontend**: From `frontend/`, run `npm install` and `npm run dev -- --host 0.0.0.0 --port 5173`.

### Verification Endpoints
- **Service Health**: `GET http://localhost:8000/health`
- **Dashboard Metrics**: `GET http://localhost:8000/api/v1/dashboard/summary`
- **Run Full Pipeline**: `POST http://localhost:8000/api/v1/analysis/run`
- **Interactive Swagger Docs**: `http://localhost:8000/docs`
- **Frontend Dashboard**: `http://localhost:5173/`

---

## AWS Infrastructure (`terraform/`)

ModelVault includes a production-style AWS infrastructure blueprint managed via Terraform:

```
                  Browser Client
                        │
             ┌──────────▼──────────┐
             │ CloudFront CDN (HTTPS)│
             └──────────┬──────────┘
                        │ (Origin Access Control - OAC)
             ┌──────────▼──────────┐
             │  S3 Frontend Bucket │
             │  (React / Vite SPA) │
             └─────────────────────┘
                        │
             ┌──────────▼──────────┐
             │ ALB Listener (HTTPS)│
             └──────────┬──────────┘
                        │ (Port 8000)
             ┌──────────▼──────────┐
             │  ECS Fargate Task   │ ──(KMS)─> S3 Storage Bucket
             │  (FastAPI Backend)  │ ──(Logs)─> CloudWatch Log Group
             └──────────┬──────────┘
                        │ (Port 5432 - Private Subnet)
             ┌──────────▼──────────┐
             │ RDS PostgreSQL (KMS)│
             └─────────────────────┘
```

### Provisioning with Environment Variables

Pass sensitive variables via Terraform's `TF_VAR_` environment variables instead of CLI `-var` flags so credentials do not appear in shell history or process listings:

```bash
cd terraform

# Export the sensitive database password in your shell session
export TF_VAR_db_password="YourSecurePassword123!"
# PowerShell: $env:TF_VAR_db_password = "YourSecurePassword123!"

# 1. Initialize Terraform providers
terraform init

# 2. Review execution plan (non-destructive)
terraform plan

# 3. Apply AWS infrastructure
terraform apply -auto-approve
```

#### Provisioned AWS Resources
- **VPC & Subnets**: Multi-AZ public subnets for ALB/ECS and private subnets for RDS.
- **Frontend S3 & CloudFront**: S3 static asset bucket with Origin Access Control (OAC) and SPA routing rules.
- **KMS Key**: Customer Managed Key for encryption at rest (RDS, S3, CloudWatch).
- **Security Groups**: ALB ingress (ports 80 & 443); ECS task ingress (port 8000 from ALB only); RDS PostgreSQL ingress (port 5432 from ECS only).
- **RDS PostgreSQL**: Non-public `db.t3.micro` instance in a private subnet with KMS encryption at rest.
- **ECS Fargate**: Managed cluster with container auto-healing, Secrets Manager integration, and health checks.
- **S3 Bucket**: Versioned & KMS-encrypted bucket for ML models and raw log evidence.
- **CloudWatch**: Log group `/ecs/modelvault-backend` with KMS encryption and 30-day retention.

---

## Automated GitHub Actions CI/CD Pipeline (`.github/workflows/ci-cd.yml`)

The CI/CD workflow triggers automatically on pushes and pull requests to `main` / `master`:

1. **Backend Test & Lint**: Executes `pytest` (`backend/tests`) and `ruff` checks (`backend/app`, `backend/tests`).
2. **Frontend Build**: Runs `npm ci` and `npm run build` in `frontend/`.
3. **Terraform Validation**: Runs `terraform fmt -check`, `terraform init -backend=false`, and `terraform validate` in `terraform/`.
4. **Docker Build & ECR Push** *(main/master with AWS credentials configured)*: Builds `backend/Dockerfile`, tags with commit SHA and `:latest`, and pushes to Amazon ECR.
5. **Cloud Deployment & Health Check** *(main/master with AWS credentials configured)*: Updates ECS Fargate, syncs `frontend/dist/` to S3, invalidates CloudFront, and verifies `/health`.

---

## Local Testing & Verification

Run the full async backend test suite locally:

```bash
cd backend
python -m pytest tests -v
```

All 41 unit and integration tests run against an isolated in-memory SQLite database configured in `backend/tests/conftest.py`.

Build the frontend bundle locally:

```bash
cd frontend
npm run build
```

---

## Limitations & Future Work

ModelVault is a hackathon and technical-demonstration prototype rather than a production-hardened security platform. Key gaps observed in the current codebase include:

- **Authentication & Authorization**: FastAPI endpoints (including pipeline triggers such as `POST /api/v1/analysis/run` and incident triage `PATCH /api/v1/suspicious-events/{id}/triage`) do not currently enforce JWT/OAuth2 authentication, API keys, or RBAC. The UI `SignUp` flow only records an operator display handle in browser `localStorage`, and `backend/app/core/config.py` ships with development fallback secrets/credentials unless overridden via environment variables.
- **ML Model Tuning & Evaluation**: `AnomalyDetector` uses fixed Isolation Forest defaults (`n_estimators=100`, `contamination=0.33`, `random_state=42`) with fit-time Min-Max normalization and a quantile cutoff directly on the ingested dataset. There are no held-out evaluation splits, labeled ground-truth precision/recall tuning loops, hyperparameter optimization, or automated drift retraining.
- **Batch Ingestion Only (No Real-Time Streaming)**: `IngestionService` loads static JSON/CSV snapshots from `data/` rather than subscribing to live CloudTrail, S3 access logs, or EventBridge/Kinesis streams.
- **In-Process Correlation & Scaling**: `AnalysisPipeline` and `CrossSourceCorrelationEngine` load normalized events and correlation lookup maps into memory during a request/startup run without background worker queues (e.g., Celery/SQS), windowed streaming queries, or API rate limiting.
- **Database Migration & Cloud Readiness Parity**: Local quick-starts default to SQLite (`modelvault_dev.db`) via `seed.py` / `Base.metadata.create_all`, whereas full Alembic migration history (`002`–`004`), ACM HTTPS termination (`acm_certificate_arn`), and AWS Secrets Manager wiring require explicit PostgreSQL/AWS deployment configuration.

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
