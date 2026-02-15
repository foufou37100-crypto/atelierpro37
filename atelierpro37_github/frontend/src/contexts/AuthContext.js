import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Configure axios defaults
axios.defaults.withCredentials = true;

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const tokenRef = useRef(token);

  // Keep ref in sync with state
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  const checkAuth = useCallback(async () => {
    const currentToken = tokenRef.current || localStorage.getItem('token');
    if (!currentToken) {
      setLoading(false);
      return;
    }
    
    try {
      const response = await axios.get(`${API_URL}/api/auth/me`, { 
        headers: { Authorization: `Bearer ${currentToken}` },
        withCredentials: true 
      });
      setUser(response.data);
      setToken(currentToken);
    } catch (error) {
      setUser(null);
      setToken(null);
      localStorage.removeItem('token');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (email, password) => {
    const response = await axios.post(`${API_URL}/api/auth/login`, {
      email,
      password
    }, { withCredentials: true });
    
    const { access_token, user: userData } = response.data;
    setToken(access_token);
    tokenRef.current = access_token;
    localStorage.setItem('token', access_token);
    setUser(userData);
    return userData;
  };

  const register = async (email, password, name) => {
    const response = await axios.post(`${API_URL}/api/auth/register`, {
      email,
      password,
      name
    }, { withCredentials: true });
    
    const { access_token, user: userData } = response.data;
    setToken(access_token);
    tokenRef.current = access_token;
    localStorage.setItem('token', access_token);
    setUser(userData);
    return userData;
  };

  const processGoogleSession = async (sessionId) => {
    const response = await axios.post(`${API_URL}/api/auth/session`, {
      session_id: sessionId
    }, { withCredentials: true });
    
    const { user: userData } = response.data;
    setUser(userData);
    return userData;
  };

  const logout = async () => {
    try {
      await axios.post(`${API_URL}/api/auth/logout`, {}, { withCredentials: true });
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
      setToken(null);
      tokenRef.current = null;
      localStorage.removeItem('token');
    }
  };

  // Create memoized axios instance with auth
  const api = useMemo(() => {
    const instance = axios.create({
      baseURL: `${API_URL}/api`,
      withCredentials: true
    });

    instance.interceptors.request.use((config) => {
      const currentToken = tokenRef.current || localStorage.getItem('token');
      if (currentToken) {
        config.headers.Authorization = `Bearer ${currentToken}`;
      }
      return config;
    });

    instance.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          setUser(null);
          setToken(null);
          tokenRef.current = null;
          localStorage.removeItem('token');
        }
        return Promise.reject(error);
      }
    );

    return instance;
  }, []);

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    processGoogleSession,
    api,
    isAuthenticated: !!user
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
