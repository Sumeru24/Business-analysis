import io
import re
import pandas as pd
import requests as _requests


# ---------------------------------------------------------------------------
# 1. Paste CSV text → DataFrame
# ---------------------------------------------------------------------------
def connect_paste(csv_text: str) -> pd.DataFrame:
    """Parse raw CSV text into a DataFrame."""
    if not csv_text or not csv_text.strip():
        raise ValueError("Empty data — nothing to parse.")
    return pd.read_csv(io.StringIO(csv_text))


# ---------------------------------------------------------------------------
# 2. Google Sheets URL → DataFrame
# ---------------------------------------------------------------------------
def _sheets_url_to_csv(url: str) -> str:
    """Convert a Google Sheets share URL to a direct CSV export URL."""
    # Handles both /d/SPREADSHEET_ID/edit and /d/SPREADSHEET_ID/view formats
    m = re.search(r"/spreadsheets/d/([a-zA-Z0-9_-]+)", url)
    if not m:
        raise ValueError("Not a valid Google Sheets URL.")
    sid = m.group(1)
    gid_match = re.search(r"[?&]gid=(\d+)", url)
    gid = gid_match.group(1) if gid_match else "0"
    return f"https://docs.google.com/spreadsheets/d/{sid}/export?format=csv&gid={gid}"


def connect_google_sheets(url: str) -> pd.DataFrame:
    """Fetch a public Google Sheet as CSV."""
    csv_url = _sheets_url_to_csv(url)
    resp = _requests.get(csv_url, timeout=30)
    if resp.status_code != 200:
        raise ValueError(
            f"Failed to fetch Google Sheet (HTTP {resp.status_code}). "
            "Make sure the sheet is shared as 'Anyone with the link'."
        )
    return pd.read_csv(io.StringIO(resp.text))


# ---------------------------------------------------------------------------
# 3. SQL database → DataFrame
# ---------------------------------------------------------------------------
def connect_database(connection_string: str, query: str) -> pd.DataFrame:
    """
    Connect to a SQL database and run a query.

    Supported connection strings:
      - sqlite:///path/to/db.sqlite
      - postgresql://user:pass@host:5432/dbname
      - mysql+pymysql://user:pass@host:3306/dbname
      - mssql+pyodbc://user:pass@host/dbname?driver=ODBC+Driver
    """
    try:
        from sqlalchemy import create_engine
    except ImportError:
        raise ImportError(
            "sqlalchemy is required for database connections. "
            "Install with: pip install sqlalchemy"
        )

    engine = create_engine(connection_string)
    with engine.connect() as conn:
        df = pd.read_sql(query, conn)
    return df


# ---------------------------------------------------------------------------
# 4. REST API → DataFrame
# ---------------------------------------------------------------------------
def connect_api(
    url: str,
    headers: dict | None = None,
    json_path: str | None = None,
    method: str = "GET",
    body: dict | None = None,
) -> pd.DataFrame:
    """
    Fetch data from a REST API and normalize into a DataFrame.

    Args:
        url:        API endpoint URL
        headers:    Optional HTTP headers (e.g. Authorization)
        json_path:  Dot-separated path to the data array in the JSON response
                    e.g. "data.results" or "items"
        method:     HTTP method (GET or POST)
        body:       Optional JSON body for POST requests
    """
    kwargs = {"timeout": 30}
    if headers:
        kwargs["headers"] = headers

    if method.upper() == "POST":
        resp = _requests.post(url, json=body, **kwargs)
    else:
        resp = _requests.get(url, **kwargs)

    if resp.status_code != 200:
        raise ValueError(f"API returned HTTP {resp.status_code}: {resp.text[:300]}")

    data = resp.json()

    # Navigate to nested path if specified
    if json_path:
        for key in json_path.split("."):
            if isinstance(data, dict):
                data = data[key]
            elif isinstance(data, list) and key.isdigit():
                data = data[int(key)]
            else:
                raise ValueError(f"Cannot navigate to '{json_path}' in response.")

    if isinstance(data, list):
        return pd.DataFrame(data)
    elif isinstance(data, dict):
        # Try common wrapper keys
        for wrap_key in ("data", "results", "items", "records", "rows"):
            if wrap_key in data and isinstance(data[wrap_key], list):
                return pd.DataFrame(data[wrap_key])
        # Single object — wrap in a list
        return pd.DataFrame([data])
    else:
        raise ValueError(f"Unexpected response type: {type(data).__name__}")
