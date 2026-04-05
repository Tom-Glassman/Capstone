import requests

# Login to get token
url = "http://34.236.33.212:8000/auth/token"
data = {
    "username": "testuser",
    "password": "testpass123"
}

response = requests.post(url, json=data)
print("LOGIN STATUS:", response.status_code)
print("TOKEN:", response.json())

# Save the token for next test
if response.status_code == 200:
    token = response.json()["access_token"]
    print("\nToken obtained successfully!")
    print("Use this token for authenticated requests")
