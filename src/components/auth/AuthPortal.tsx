import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  FolderTree,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useErapor } from '../../context/EraporContext';

export const AuthPortal: React.FC = () => {
  const {
    firebaseUser,
    googleTokenReady,
    isConnectingGoogle,
    isBootstrapping,
    isLoadingDb,
    isSyncing,
    needsSetup,
    needsInitialAdmin,
    connectGoogleWorkspace,
    initializeWorkspaceSystem,
    createInitialSuperAdmin,
    loginWithCredentials,
    logoutAll,
  } = useErapor();

  const [adminNama, setAdminNama] = useState('Administrator SKB Gianyar');
  const [adminUser, setAdminUser] = useState('superadmin');
  const [adminEmail, setAdminEmail] = useState(firebaseUser?.email || '');
  const [adminPass, setAdminPass] = useState('');
  const [adminPassConfirm, setAdminPassConfirm] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (adminPass.length < 8) {
      setFormError('Kata sandi minimal 8 karakter.');
      return;
    }
    if (adminPass !== adminPassConfirm) {
      setFormError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    try {
      await createInitialSuperAdmin({
        nama: adminNama,
        username: adminUser,
        email: adminEmail || firebaseUser?.email || '',
        password: adminPass,
      });
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Gagal membuat akun administrator.');
    }
  };

  const handleCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsLoggingIn(true);
    try {
      await loginWithCredentials(loginUsername, loginPassword);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Login gagal.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Institutional Column */}
        <div className="lg:col-span-5 bg-[#0F2744] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 bg-white rounded-xl p-1.5 shrink-0 flex items-center justify-center">
                <img
                  src="/assets/aistudio/image_cca7e989.png"
                  alt="Logo Kabupaten Gianyar"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <p className="text-xs font-medium text-amber-300 tracking-wide">
                  UPTD SPNF SKB KAB. GIANYAR
                </p>
                <h1 className="text-lg font-bold tracking-tight text-white leading-snug mt-0.5">
                  E-Rapor Kesetaraan Paket A
                </h1>
              </div>
            </div>

            <div className="mt-8 space-y-4">
              <p className="text-sm text-slate-200 leading-relaxed">
                Sistem administrasi penilaian autentik dan penyusunan rapor Pendidikan Kesetaraan
                Paket A berbasis Kurikulum Merdeka Tahun 2026.
              </p>

              <div className="pt-4 border-t border-white/15 space-y-3 text-xs text-slate-200">
                <div className="flex items-start gap-2.5">
                  <Database className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>Database utama terintegrasi langsung dengan 18 sheet Google Sheets.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <FolderTree className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>Arsip foto, logo, tanda tangan, PDF rapor, dan cadangan tersimpan aman di Google Drive.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>Hak akses berjenjang untuk Administrator, Kepala SKB, Tutor, Wali Kelas, dan Peserta Didik.</span>
                </div>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-400 mt-8 pt-4 border-t border-white/10">
            Kurikulum Merdeka 2026 · Kabupaten Gianyar, Provinsi Bali
          </p>
        </div>

        {/* Right Interactive Column */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          {!googleTokenReady ? (
            <div>
              <h2 className="text-xl font-bold text-slate-900">Hubungkan Akun Google Workspace</h2>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Masuk dengan akun Google resmi lembaga atau akun yang diberi akses untuk
                menghubungkan database Google Sheets dan penyimpanan Google Drive.
              </p>

              <div className="mt-6">
                <button
                  type="button"
                  disabled={isConnectingGoogle}
                  onClick={connectGoogleWorkspace}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isConnectingGoogle ? 'Menghubungkan...' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>
              </div>
            </div>
          ) : isLoadingDb ? (
            <div className="py-10 flex flex-col items-center justify-center text-center">
              <Loader2 className="w-8 h-8 text-blue-700 animate-spin" />
              <p className="text-sm font-semibold text-slate-900 mt-4">
                Memeriksa Database & Folder Google Drive
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Menghubungkan ke akun {firebaseUser?.email}
              </p>
            </div>
          ) : needsSetup ? (
            <div>
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Inisialisasi Sistem Pertama Kali</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Terhubung sebagai {firebaseUser?.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={logoutAll}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Ganti Akun
                </button>
              </div>

              <p className="text-sm text-slate-600 mt-4 leading-relaxed">
                Database <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">DB_E_RAPOR_PAKET_A_SKB_GIANYAR</span> belum ditemukan di Google Drive akun ini. Klik tombol di bawah untuk membuat seluruh struktur secara otomatis:
              </p>

              <ul className="mt-4 space-y-2 text-xs text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Folder Drive <strong>E-RAPOR SKB GIANYAR</strong> beserta 7 subfolder arsip resmi</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Spreadsheet utama dengan 18 sheet terstruktur dan ID unik</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Unggah otomatis Logo Kabupaten Gianyar ke folder 01_LOGO_LEMBAGA</span>
                </li>
              </ul>

              <button
                type="button"
                disabled={isBootstrapping}
                onClick={initializeWorkspaceSystem}
                className="mt-6 w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isBootstrapping && <Loader2 className="w-4 h-4 animate-spin" />}
                {isBootstrapping ? 'Membuat Database & Folder...' : 'Setup Database & Folder Sekarang'}
              </button>
            </div>
          ) : needsInitialAdmin ? (
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Aktivasi Super Administrator</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Buat akun pengelola utama pertama untuk mengunci akses sistem
                  </p>
                </div>
                <button
                  type="button"
                  onClick={logoutAll}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              </div>

              <form onSubmit={handleCreateAdmin} className="mt-5 space-y-3.5">
                {formError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      required
                      value={adminNama}
                      onChange={(e) => setAdminNama(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Username Login
                    </label>
                    <input
                      type="text"
                      required
                      value={adminUser}
                      onChange={(e) => setAdminUser(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Google (untuk login cepat sesuai akun Google)
                  </label>
                  <input
                    type="email"
                    required
                    value={adminEmail || firebaseUser?.email || ''}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Kata Sandi (min. 8 karakter)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={adminPass}
                      onChange={(e) => setAdminPass(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Ulangi Kata Sandi
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={adminPassConfirm}
                      onChange={(e) => setAdminPassConfirm(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSyncing}
                  className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isSyncing && <Loader2 className="w-4 h-4 animate-spin" />}
                  Buat Akun Super Administrator & Masuk
                </button>
              </form>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Masuk ke Akun E-Rapor</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Google Workspace terhubung: {firebaseUser?.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={logoutAll}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Ganti Google
                </button>
              </div>

              <form onSubmit={handleCredentialLogin} className="mt-5 space-y-4">
                {formError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Username atau Email Pengguna
                  </label>
                  <input
                    type="text"
                    required
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="Masukkan username atau email terdaftar"
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kata Sandi</label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isLoggingIn ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  Masuk Aplikasi E-Rapor
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
