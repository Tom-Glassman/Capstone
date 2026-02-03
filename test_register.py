import requests

url = "http://localhost:8000/auth/register"
data = {
    "username": "testuser",
    "password": "testpass123"
}

try:
    print("Sending request...")
    response = requests.post(url, json=data, timeout=10)
    print("STATUS:", response.status_code)
    print("BODY:", response.text)
except requests.exceptions.Timeout:
    print("Request timed out - database connection issue likely")
except requests.exceptions.ConnectionError:
    print("Cannot connect to server")
except Exception as e:
    print(f"Error: {e}")