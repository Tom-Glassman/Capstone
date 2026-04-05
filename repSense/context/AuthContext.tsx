import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = 'auth_token';

type AuthContextType = {
    token: string | null;
    login: (token: string) => void;
    loginNew: (token: string) => void;
    logout: () => void;
    isAuthenticated: boolean;
    isLoading: boolean;
    isNewUser: boolean;
    clearNewUser: () => void;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [token, setToken]       = useState<string | null>(null);
    const [isNewUser, setIsNewUser] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    // Restore token from storage on startup
    useEffect(() => {
        AsyncStorage.getItem(TOKEN_KEY)
            .then(stored => { if (stored) setToken(stored); })
            .finally(() => setIsLoading(false));
    }, []);

    const login = (t: string) => {
        AsyncStorage.setItem(TOKEN_KEY, t);
        setToken(t);
    };

    const loginNew = (t: string) => {
        AsyncStorage.setItem(TOKEN_KEY, t);
        setIsNewUser(true);
        setToken(t);
    };

    const logout = () => {
        AsyncStorage.removeItem(TOKEN_KEY);
        setToken(null);
    };

    const clearNewUser = () => setIsNewUser(false);

    return (
        <AuthContext.Provider value={{ token, login, loginNew, logout, isAuthenticated: !!token, isLoading, isNewUser, clearNewUser }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
}