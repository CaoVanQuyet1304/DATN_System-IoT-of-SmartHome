<template>
  <div class="auth-layout">
    <div class="auth-register-container">
      <div class="auth-register-card">
        <div class="auth-register-header">
          <div class="brand-icon">
            <i class="bi bi-cpu-fill"></i>
          </div>
          <h1 class="auth-register-title">Đăng ký</h1>
          <p class="auth-register-subtitle">Tạo tài khoản mới</p>
        </div>

        <div v-if="error" class="auth-error-message">
          <i class="bi bi-exclamation-circle"></i>
          {{ error }}
        </div>

        <div v-if="success" class="auth-success-message">
          <i class="bi bi-check-circle"></i>
          {{ success }}
        </div>

        <form v-if="!success" @submit.prevent="handleRegister">
          <div class="form-row">
            <div class="auth-form-group">
              <label class="auth-form-label">Họ và tên</label>
              <div class="auth-input-wrapper">
                <i class="bi bi-person auth-input-icon"></i>
                <input
                  type="text"
                  v-model="fullName"
                  class="auth-form-input"
                  placeholder="Nhập họ và tên"
                  required
                >
              </div>
            </div>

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
          </div>

          <div class="auth-form-group">
            <label class="auth-form-label">Mật khẩu</label>
            <div class="auth-input-wrapper">
              <i class="bi bi-lock auth-input-icon"></i>
              <input
                :type="showPassword ? 'text' : 'password'"
                v-model="password"
                class="auth-form-input"
                placeholder="Nhập mật khẩu (tối thiểu 6 ký tự)"
                required
              >
              <button type="button" class="auth-toggle-password" @click="showPassword = !showPassword">
                <i :class="showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'"></i>
              </button>
            </div>
          </div>

          <div class="auth-form-group">
            <label class="auth-form-label">Xác nhận mật khẩu</label>
            <div class="auth-input-wrapper">
              <i class="bi bi-lock-fill auth-input-icon"></i>
              <input
                :type="showPassword ? 'text' : 'password'"
                v-model="confirmPassword"
                class="auth-form-input"
                placeholder="Nhập lại mật khẩu"
                required
              >
            </div>
          </div>

          <button type="submit" class="auth-btn auth-btn-primary" :disabled="isLoading">
            <span v-if="isLoading" class="spinner"></span>
            <span v-else>Đăng ký</span>
          </button>
        </form>

        <div class="auth-login-link">
          Đã có tài khoản? <router-link to="/login">Đăng nhập ngay</router-link>
        </div>
      </div>

      <p class="auth-version">Monolith IoT v1.0</p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import authStore from '../stores/auth.js'

const router = useRouter()

const fullName = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const isLoading = ref(false)
const error = ref('')
const success = ref('')

async function handleRegister() {
  isLoading.value = true
  error.value = ''

  // Validation
  if (password.value !== confirmPassword.value) {
    error.value = 'Mật khẩu xác nhận không khớp'
    isLoading.value = false
    return
  }

  if (password.value.length < 6) {
    error.value = 'Mật khẩu phải có ít nhất 6 ký tự'
    isLoading.value = false
    return
  }

  try {
    const result = await authStore.register({
      fullName: fullName.value,
      email: email.value,
      password: password.value
    })

    if (!result.success) {
      throw new Error(result.error)
    }

    success.value = 'Đăng ký thành công! Chuyển hướng đến trang đăng nhập...'

    // Redirect after 2 seconds
    setTimeout(() => {
      router.push('/login')
    }, 2000)

  } catch (err) {
    error.value = err.message
  } finally {
    isLoading.value = false
  }
}
</script>