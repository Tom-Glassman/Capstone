import { createContext, useContext, useState, ReactNode } from 'react';

type AuthContextType = {
    token: string | null;
    login: (token: string) => void;
    loginNew: (token: string) => void;
    logout: () => void;
    isAuthenticated: boolean;
    isNewUser: boolean;
    clearNewUser: () => void;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [token, setToken] = useState<string | null>(null);
    const [isNewUser, setIsNewUser] = useState(false);

    const login = (token: string) => {
        setToken(token);
    };

    const loginNew = (token: string) => {
        setIsNewUser(true);
        setToken(token);
    };

    const logout = () => {
        setToken(null);
    };

    const clearNewUser = () => setIsNewUser(false);

    return (
        <AuthContext.Provider value={{ token, login, loginNew, logout, isAuthenticated: !!token, isNewUser, clearNewUser }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within an AuthProvider');
    return context;
}