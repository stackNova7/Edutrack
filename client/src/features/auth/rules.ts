// The same limits as the API, so most mistakes are caught before sending.

export const nameRule = (name: string) => {
  if (!name.trim()) return 'Enter your name.'
  if (name.trim().length > 80) return 'Keep your name to 80 characters or fewer.'
}

export const emailRule = (email: string) => {
  if (!email.trim()) return 'Enter your email address.'
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter an email like name@example.com.'
}

export const newPasswordRule = (password: string) => {
  if (!password) return 'Choose a password.'
  if (password.length < 8) return 'Use at least 8 characters.'
  if (password.length > 128) return 'Use 128 characters or fewer.'
}

export const passwordRule = (password: string) => {
  if (!password) return 'Enter your password.'
}
