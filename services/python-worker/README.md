# Python Worker

This is the Python worker for the Qflix project.

## Setup

```bash
cd services/python-worker
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

## Development

```bash
pip install -e ".[dev]"
```

## Run

```bash
python -m qflix_worker
```
