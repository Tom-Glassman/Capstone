import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = "http://34.236.33.212:8000";

// ---- Types ----

export interface User {
    id: number;
    username: string;
    email: string;
    name?: string;
    birth_year?: number;
    weight?: number;
    height?: number;
    sex?: string;
    profile_image_url?: string;
    friends: Friend[];
    sessions: Session[];
}

export interface Friend {
    id: number;
    username: string;
    name?: string;
    profile_image_url?: string;
}

export interface Session {
    id: number;
    user_id: number;
    timestamp: string;
    barbell_motion?: Record<string, unknown>;
    emg_signals?: Record<string, number[]>;
    analysis_results?: SessionAnalysis;
}

export interface ChannelAnalysis {
    chart_emg_b64: string;
    chart_rms_b64: string;
    chart_variance_b64: string;
}

export interface SessionAnalysis {
    // new format: per-channel
    channels?: Record<string, ChannelAnalysis>;
    // legacy single-channel (kept for backwards compat)
    chart_emg_b64?: string;
    chart_rms_b64?: string;
    chart_variance_b64?: string;
}

export interface AuthToken {
    access_token: string;
    token_type: string;
}

// ---- Helpers ----

async function authHeader(): Promise<Record<string, string>> {
    const token = await AsyncStorage.getItem('auth_token') ?? await AsyncStorage.getItem('token');
    if (!token) throw new Error("Not logged in");
    return { "Authorization": `Bearer ${token}` };
}

// ---- Auth ----

export async function register(
    username: string,
    email: string,
    password: string
): Promise<User> {
    const res = await fetch(`${BASE_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password })
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
}

export async function login(
    username: string,
    email: string,
    password: string
): Promise<AuthToken> {
    const res = await fetch(`${BASE_URL}/auth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password })
    });
    if (!res.ok) throw new Error(`Login failed: ${res.status} ${await res.text()}`);
    const data: AuthToken = await res.json();
    await AsyncStorage.setItem('token', data.access_token);
    return data;
}

export async function logout(): Promise<void> {
    await AsyncStorage.removeItem('token');
}

// ---- User ----

export async function getMe(): Promise<User> {
    const res = await fetch(`${BASE_URL}/auth/me`, {
        headers: await authHeader()
    });
    if (!res.ok) throw new Error("Failed to fetch user");
    return res.json();
}

export async function updateProfile(updates: Partial<{
    name: string;
    email: string;
    birth_year: number;
    weight: number;
    height: number;
    sex: string;
    profile_image_url: string;
}>): Promise<User> {
    const res = await fetch(`${BASE_URL}/auth/me`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...await authHeader() },
        body: JSON.stringify(updates)
    });
    if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
    return res.json();
}

export async function searchUsers(username: string): Promise<Friend[]> {
    const res = await fetch(`${BASE_URL}/auth/users?username=${username}`, {
        headers: await authHeader()
    });
    if (!res.ok) throw new Error("Search failed");
    return res.json();
}

export async function getUserById(userId: number): Promise<User> {
    const res = await fetch(`${BASE_URL}/auth/users/${userId}`, {
        headers: await authHeader()
    });
    if (!res.ok) throw new Error("User not found");
    return res.json();
}

// ---- Friends ----

export async function addFriend(friendId: number): Promise<User> {
    const res = await fetch(`${BASE_URL}/auth/friends/${friendId}`, {
        method: "POST",
        headers: await authHeader()
    });
    if (!res.ok) throw new Error("Failed to add friend");
    return res.json();
}

export async function removeFriend(friendId: number): Promise<User> {
    const res = await fetch(`${BASE_URL}/auth/friends/${friendId}`, {
        method: "DELETE",
        headers: await authHeader()
    });
    if (!res.ok) throw new Error("Failed to remove friend");
    return res.json();
}

// ---- Sessions ----

export async function uploadSession(
    emgSignals: Record<string, number[]>,
    barbellMotion?: Record<string, unknown>
): Promise<Session> {
    const res = await fetch(`${BASE_URL}/api/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...await authHeader() },
        body: JSON.stringify({
            emg_signals: emgSignals,
            barbell_motion: barbellMotion ?? null
        })
    });
    if (!res.ok) throw new Error("Upload failed");
    return res.json();
}

export async function getSessions(): Promise<Session[]> {
    const res = await fetch(`${BASE_URL}/api/sessions`, {
        headers: await authHeader()
    });
    if (!res.ok) throw new Error("Failed to fetch sessions");
    return res.json();
}

export async function getSession(sessionId: number): Promise<Session> {
    const res = await fetch(`${BASE_URL}/api/sessions/${sessionId}`, {
        headers: await authHeader()
    });
    if (!res.ok) throw new Error("Session not found");
    return res.json();
}

export async function deleteSession(sessionId: number): Promise<void> {
    const res = await fetch(`${BASE_URL}/api/sessions/${sessionId}`, {
        method: "DELETE",
        headers: await authHeader()
    });
    if (!res.ok) throw new Error("Failed to delete session");
}