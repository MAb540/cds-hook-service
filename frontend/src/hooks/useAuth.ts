import {createContext, ReactNode, useContext, useState} from 'react';


export interface Auth{
    patientProfile?: {
      id: string,
     name: string
    },
    isAuthenticated: boolean
    isLoading: boolean
}

export const AuthContext = createContext<Auth | null>(null);

export const useAuth = () => {
    const auth =  useContext(AuthContext);
    return {
        ...auth
    }
}


