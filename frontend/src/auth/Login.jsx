import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import { useAuth } from '../features/auth/AuthContext';
import { loginRequest } from '../features/auth/api';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setGeneralError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGeneralError('');
    setFieldErrors({});

    const errors = {};
    if (!form.email.trim()) {
      errors.email = 'Email wajib diisi.';
    } else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      errors.email = 'Format email belum benar. Contoh: nama@email.com';
    }
    if (!form.password) {
      errors.password = 'Password wajib diisi.';
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await loginRequest({
        email: form.email.trim(),
        password: form.password,
      });
      login(data.user, data.token);
      const target =
        data.user.role === 'admin'
          ? '/admin'
          : data.user.role === 'partner'
            ? '/partner'
            : '/';
      navigate(target, { replace: true });
    } catch (err) {
      const status = err.response?.status;
      const serverErrors = err.response?.data?.errors;

      if (status === 422 && serverErrors) {
        const mapped = {};
        for (const [key, messages] of Object.entries(serverErrors)) {
          mapped[key] = Array.isArray(messages) ? messages[0] : messages;
        }
        setFieldErrors(mapped);
      } else if (!err.response) {
        setGeneralError('Tidak bisa terhubung ke server. Periksa koneksi internet kamu.');
      } else {
        setGeneralError('Terjadi kendala saat masuk. Coba lagi dalam beberapa saat.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-dvh bg-canvas">
      <main className="flex-1 flex flex-col justify-center w-full max-w-sm mx-auto px-4 py-12">

        {/* Logo + judul */}
        <div className="mb-8">
          <div
            className="w-12 h-12 rounded-btn bg-brand flex items-center justify-center text-white text-xl font-bold mb-5"
            aria-hidden="true"
          >
            Q
          </div>
          <h1 className="text-2xl font-bold text-ink-900 leading-tight">
            Masuk ke QIW
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            Pakai email dan password yang sudah kamu daftarkan
          </p>
        </div>

        {/* Alert error umum */}
        {generalError && (
          <Alert variant="error" className="mb-5">
            {generalError}
          </Alert>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <Input
            id="email"
            name="email"
            type="email"
            label="Email"
            autoComplete="email"
            placeholder="nama@email.com"
            required
            value={form.email}
            onChange={handleChange}
            error={fieldErrors.email}
          />

          <Input
            id="password"
            name="password"
            type="password"
            label="Password"
            autoComplete="current-password"
            placeholder="••••••••"
            required
            value={form.password}
            onChange={handleChange}
            error={fieldErrors.password}
          />

          <Button
            type="submit"
            variant="primary"
            fullWidth
            isLoading={isSubmitting}
            className="mt-2"
          >
            Masuk
          </Button>
        </form>

        <p className="mt-6 text-sm text-ink-500 text-center">
          Belum punya akun?{' '}
          <a href="/register" className="text-link font-semibold hover:underline">
            Daftar sebagai Customer
          </a>
        </p>
        <p className="mt-2 text-sm text-ink-500 text-center">
          Ingin jadi Mitra?{' '}
          <a href="/daftar-mitra" className="text-link font-semibold hover:underline">
            Daftar sebagai Mitra
          </a>
        </p>
      </main>
    </div>
  );
}
