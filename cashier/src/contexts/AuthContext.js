// src/context/AuthContext.js
import React, { createContext, useState, useEffect } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import axios from 'axios';
import { DEFAULT_PATHS } from 'config.js';

const PUBLIC_PATHS = [
  DEFAULT_PATHS.LOGIN,
  DEFAULT_PATHS.REGISTER,
  DEFAULT_PATHS.FORGOT_PASSWORD,
  DEFAULT_PATHS.RESET_PASSWORD,
  DEFAULT_PATHS.NOTFOUND,
  DEFAULT_PATHS.UNAUTHORIZED,
  DEFAULT_PATHS.INVALID_ACCESS,
];

const isPublicPath = (pathname) =>
  PUBLIC_PATHS.some((route) => pathname === route || pathname.startsWith(`${route}/`));

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const history = useHistory();
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState(null);
  const [activePlans, setActivePlans] = useState([]);
  const [kotUserExists, setKotUserExists] = useState(false);
  const [isLogin, setIsLogin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [cashierType, setCashierType] = useState('qsr');

  const fetchUserSubscriptions = async () => {
    try {
      const response = await axios.get(
        `${process.env.REACT_APP_API}/subscription/get`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`,
          },
        }
      );
      let allPlans = [];
      if (response.data?.data?.length > 0) {
        const active = response.data.data.filter((plan) => plan.status === 'active');
        allPlans = active.map((plan) => plan.plan_name);
      }
      setActivePlans(allPlans);

      if (allPlans.includes('KOT Panel')) {
        try {
          const res = await axios.get(
            `${process.env.REACT_APP_API}/panel-user/KOT Panel`,
            {
              headers: {
                Authorization: `Bearer ${localStorage.getItem('token')}`,
              },
            }
          );
          setKotUserExists(res.data?.exists || false);
        } catch (error) {
          console.error('Error checking KOT panel user existence:', error);
          setKotUserExists(false);
        }
      } else {
        setKotUserExists(false);
      }
    } catch (error) {
      console.error('Error fetching subscription plans:', error);
    }
  };

  // Load user from token on initial load
  useEffect(() => {
    const token = localStorage.getItem('token');
    console.log(token);
    if (token) {
      axios
        .get(`${process.env.REACT_APP_API}/user/get`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        .then((res) => {
          if (res.data === 'Null') {
            console.log('Null Token Expired');
            localStorage.removeItem('token');
            localStorage.removeItem('cashierType');
            setCurrentUser(null);
            setIsLogin(false);
          } else {
            setCurrentUser(res.data);
            setIsLogin(true);
            const savedCashierType = localStorage.getItem('cashierType');
            if (savedCashierType) {
              setCashierType(savedCashierType);
            }
          }
        })
        .catch(() => {
          localStorage.removeItem('token');
          localStorage.removeItem('cashierType');
          setCurrentUser(null);
          setIsLogin(false);
        })
        .finally(() => setLoading(false));
      fetchUserSubscriptions();
    } else {
      if (!isPublicPath(location.pathname)) {
        history.push(DEFAULT_PATHS.LOGIN);
      }
      setLoading(false);
    }
  }, []);

  const login = async (token, userData, cType = 'qsr') => {
    try {
      localStorage.setItem('token', token);
      localStorage.setItem('cashierType', cType);
      setCurrentUser(userData);
      setCashierType(cType);
      setIsLogin(true);
      await fetchUserSubscriptions();
      return { success: true };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Login failed' };
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('cashierType');
    setCurrentUser(null);
    setIsLogin(false);
  };

  return <AuthContext.Provider value={{ currentUser, activePlans, kotUserExists, isLogin, loading, cashierType, login, logout }}>{children}</AuthContext.Provider>;
};
