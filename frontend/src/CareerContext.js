import { createContext, useContext } from 'react'

export const CareerContext = createContext(null)
export const useCareer = () => useContext(CareerContext)
