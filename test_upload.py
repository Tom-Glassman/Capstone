import requests

# First, login to get token
login_url = "http://34.236.33.212:8000/auth/token"
login_data = {
    "username": "testuser",
    "password": "testpass123"
}

login_response = requests.post(login_url, json=login_data)
token = login_response.json()["access_token"]

# Now test the protected upload endpoint
upload_url = "http://3.141.167.32:8000/api/upload"
headers = {
    "Authorization": f"Bearer {token}"
}
upload_data = {
    "barbell_motion": {"rep1": [1, 2, 3], "rep2": [4, 5, 6]},
    "emg_signals": {"sensor1": [0.1, 0.2, 0.3]}
}

response = requests.post(upload_url, json=upload_data, headers=headers)
print("UPLOAD STATUS:", response.status_code)
print("RESPONSE:", response.json())
