<template>
  <div class="auth-layout">
    <div class="login-container">
      <div class="login-card">
        <div class="login-header">
          <div class="brand-icon">
            <i class="bi bi-cpu-fill"></i>
          </div>
          <h1 class="login-title">Monolith IoT</h1>
          <p class="login-subtitle">Hệ thống giám sát thiết bị IoT</p>
        </div>

        <div v-if="error" class="auth-error-message">
          <i class="bi bi-exclamation-circle"></i>
          {{ error }}
        </div>

        <form @submit.prevent="handleLogin">
          <div class="auth-form-group">
            <label class="auth-form-label">Email</label>
            <div class="auth-input-wrapper">
              <i class="bi bi-envelope auth-input-icon"></i>
              <input
                type="email"
                v-model="email"
                class="auth-form-input"
                placeholder="Nhập email"
                required
              >
            </div>
          </div>

          <div class="auth-form-group">
            <label class="auth-form-label">Mật khẩu</label>
            <div class="auth-input-wrapper">
              <i class="bi bi-lock auth-input-icon"></i>
              <input
                :type="showPassword ? 'text' : 'password'"
                v-model="password"
                class="auth-form-input"
                placeholder="Nhập mật khẩu"
                required
              >
              <button type="button" class="auth-toggle-password" @click="showPassword = !showPassword">
                <i :class="showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'"></i>
              </button>
            </div>
          </div>

          <div class="auth-form-options">
            <label class="auth-remember-me">
              <input type="checkbox" v-model="rememberMe">
              <span>Ghi nhớ đăng nhập</span>
            </label>
            <a href="#" class="auth-forgot-link" @click.prevent="forgotPassword">Quên mật khẩu?</a>
          </div>

          <button type="submit" class="auth-btn auth-btn-primary" :disabled="isLoading">
            <span v-if="isLoading" class="spinner"></span>
            <span v-else>Đăng nhập</span>
          </button>
        </form>

        <div class="auth-register-link">
          Chưa có tài khoản? <router-link to="/register">Đăng ký ngay</router-link>
        </div>
      </div>

      <p class="auth-version">Monolith IoT v2.0</p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import authStore from '../stores/auth.js'
import { useToast } from '../composables/useToast.js'

const router = useRouter()
const { success } = useToast()

const email = ref('')
const password = ref('')
const rememberMe = ref(true)
const showPassword = ref(false)
const isLoading = ref(false)
const error = ref('')

async function handleLogin() {
  isLoading.value = true
  error.value = ''

  try {
    const result = await authStore.login(email.value, password.value, rememberMe.value)

    if (!result.success) {
      throw new Error(result.error)
    }

    // Hiển thị thông báo thành công
    success('Đăng nhập thành công!')

    // Delay chuyển trang để người dùng thấy thông báo
    setTimeout(() => {
      const redirect = sessionStorage.getItem('redirectAfterLogin') || '/'
      sessionStorage.removeItem('redirectAfterLogin')
      router.push(redirect)
    }, 800)

  } catch (err) {
    error.value = err.message
  } finally {
    isLoading.value = false
  }
}

function forgotPassword() {
  alert('Vui lòng liên hệ quản trị viên để reset mật khẩu.')
}
</script>