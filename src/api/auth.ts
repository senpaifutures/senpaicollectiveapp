import apiClient from './client'
import type {
  ApiResponse,
  LoginResponse,
  RegisterData,
  RegisterResponse
} from '@/types'

export const authApi = {
  async register(data: RegisterData): Promise<ApiResponse<RegisterResponse>> {
    return apiClient.post('/auth/register', data)
  },

  // Trades proof from the sign-in page for a session here.
  async signIn(idToken: string): Promise<ApiResponse<LoginResponse>> {
    const response = await apiClient.post<ApiResponse<LoginResponse>>('/auth/sign-in', { id_token: idToken })
    if (response.status && response.data?.token) {
      apiClient.setToken(response.data.token)
    }
    return response
  },

  async verifyEmail(token: string): Promise<ApiResponse> {
    return apiClient.post('/auth/verify-email', { token })
  },

  logout() {
    apiClient.clearToken()
  }
}

export default authApi
