"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/services/api";
import "./Signup.css";

type StepKey = "email" | "otp" | "profile";
type AuthMode = "login" | "register";

const EMAIL_MAX_FONT_SIZE = 96;
const EMAIL_MIN_FONT_SIZE = 24;
const STEP_ORDER: StepKey[] = ["email", "otp", "profile"];
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/;

function BrandMark() {
  return (<div className="signup-brand-mark" aria-label="上清界"><span /><span /><span /></div>);
}

function IconArrowLeft() {
  return (<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>);
}

function formatEmailPreview(email: string) {
  const [name, domain] = email.split("@");
  if (!name || !domain) return email;
  if (name.length <= 2) return `${name[0] ?? ""}*@${domain}`;
  return `${name.slice(0, 2)}***${name.slice(-1)}@${domain}`;
}

function getPanelState(currentStep: StepKey, panelStep: StepKey) {
  const ci = STEP_ORDER.indexOf(currentStep), pi = STEP_ORDER.indexOf(panelStep);
  if (ci === pi) return "active";
  if (pi < ci) return "left";
  return "right";
}

export default function Signup() {
  const router = useRouter();
  const { toast } = useToast();

  const [mode, setMode] = useState<AuthMode>("login");
  const [slideOut, setSlideOut] = useState(false);

  // ── Shared fields ──
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [seconds, setSeconds] = useState(32);
  const [emailFontSize, setEmailFontSize] = useState(EMAIL_MAX_FONT_SIZE);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [debugCode, setDebugCode] = useState("");

  // ── Register-only fields ──
  const [step, setStep] = useState<StepKey>("email");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [hasEditedUsername, setHasEditedUsername] = useState(false);

  // ── Login flow state ──
  const [loginStep, setLoginStep] = useState<"email" | "otp" | "password">("email");
  const [loginMethod, setLoginMethod] = useState<"code" | "password">("code");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginShowPwd, setLoginShowPwd] = useState(false);

  const otpInputRef = useRef<HTMLInputElement | null>(null);
  const emailMeasureRef = useRef<HTMLSpanElement | null>(null);
  const emailWrapRef = useRef<HTMLLabelElement | null>(null);
  const previousOtpLengthRef = useRef(otp.length);

  const switchMode = (newMode: AuthMode) => {
    if (isLoading) return;
    setSlideOut(true);
    setTimeout(() => {
      setMode(newMode); setSlideOut(false); setError(""); setOtp(""); setEmail("");
      setStep("email"); setLoginStep("email"); setLoginPassword("");
      setDebugCode(""); setSeconds(32); setLoginMethod("code");
    }, 350);
  };

  // ── OTP timer ──
  const activeOtp = (mode === "login" && loginStep === "otp") || (mode === "register" && step === "otp");
  useEffect(() => {
    if (!activeOtp || seconds <= 0) return;
    const t = window.setTimeout(() => setSeconds(v => v - 1), 1000);
    return () => window.clearTimeout(t);
  }, [activeOtp, seconds]);
  useEffect(() => { if (activeOtp) { otpInputRef.current?.focus(); setSeconds(32); } }, [activeOtp]);

  // ── Auto-verify OTP when 6 digits ──
  useEffect(() => {
    const prev = previousOtpLengthRef.current;
    if (activeOtp && prev < 6 && otp.length === 6) {
      const t = window.setTimeout(() => { void handleOtpComplete(); }, 420);
      previousOtpLengthRef.current = otp.length;
      return () => window.clearTimeout(t);
    }
    previousOtpLengthRef.current = otp.length;
  }, [otp, activeOtp]);

  // ── Email font size ──
  useLayoutEffect(() => {
    const update = () => {
      const wrap = emailWrapRef.current, measure = emailMeasureRef.current;
      if (!wrap || !measure) return;
      if (!email) { setEmailFontSize(EMAIL_MAX_FONT_SIZE); return; }
      const w = wrap.clientWidth; if (w <= 0) return;
      measure.style.fontSize = `${EMAIL_MAX_FONT_SIZE}px`;
      const mw = measure.getBoundingClientRect().width; if (mw <= 0) { setEmailFontSize(EMAIL_MAX_FONT_SIZE); return; }
      setEmailFontSize(Math.max(EMAIL_MIN_FONT_SIZE, Math.min(EMAIL_MAX_FONT_SIZE, (w / mw) * EMAIL_MAX_FONT_SIZE)));
    };
    update();
    const wrap = emailWrapRef.current; if (!wrap) return;
    const ro = new ResizeObserver(() => update()); ro.observe(wrap);
    return () => ro.disconnect();
  }, [email, step, loginStep]);

  // ── Auto username from email ──
  useEffect(() => { if (hasEditedUsername || !email.includes("@")) return; setUsername(email.split("@")[0]); }, [email, hasEditedUsername]);

  const otpSlots = useMemo(() => otp.padEnd(6, " ").slice(0, 6).split(""), [otp]);

  // ══════════ SHARED HANDLERS ══════════
  const canSendCode = /\S+@\S+\.\S+/.test(email) && !isLoading;
  const canLoginPassword = /\S+@\S+\.\S+/.test(email) && loginPassword.length >= 6 && !isLoading;

  // Send code for login
  const handleLoginSendCode = async () => {
    if (!canSendCode) return;
    setIsLoading(true); setError("");
    try {
      const resp = await api.sendLoginCode(email.trim());
      setOtp(""); setDebugCode(resp.debugCode ?? ""); previousOtpLengthRef.current = 0;
      setSeconds(32); setLoginStep("otp");
      toast({ title: "验证码已发送", description: resp.debugCode ? `本地调试验证码：${resp.debugCode}` : "请输入 6 位验证码继续。" });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "发送验证码失败");
    } finally { setIsLoading(false); }
  };

  // Password login
  const handlePasswordLogin = async () => {
    if (!canLoginPassword) return;
    setIsLoading(true); setError("");
    try {
      const resp = await api.login(email.trim(), loginPassword);
      localStorage.setItem("token", resp.token ?? "");
      localStorage.setItem("user", JSON.stringify(resp.user ?? null));
      toast({ title: "登录成功", description: `欢迎回来，${resp.user?.username || ''}`, variant: "default" });
      router.push("/home");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "邮箱或密码错误");
    } finally { setIsLoading(false); }
  };

  // Send code for register
  const handleRegisterSendCode = async () => {
    if (!canSendCode) return;
    setIsLoading(true); setError("");
    try {
      const resp = await api.sendRegisterCode(email.trim());
      setOtp(""); setPassword(""); setDebugCode(resp.debugCode ?? ""); setHasEditedUsername(false);
      previousOtpLengthRef.current = 0; setSeconds(32); setStep("otp");
      toast({ title: "验证码已发送", description: resp.debugCode ? `本地调试验证码：${resp.debugCode}` : "请输入 6 位验证码继续。" });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "发送验证码失败");
    } finally { setIsLoading(false); }
  };

  // Called when OTP reaches 6 digits
  const handleOtpComplete = async () => {
    if (otp.length !== 6 || isLoading) return;

    if (mode === "login") {
      setIsLoading(true); setError("");
      try {
        await api.verifyLoginCode(email.trim(), otp);
        const resp = await api.loginByCode(email.trim(), otp);
        localStorage.setItem("token", resp.token ?? "");
        localStorage.setItem("user", JSON.stringify(resp.user ?? null));
        toast({ title: "登录成功", description: `欢迎回来，${resp.user?.username || ''}`, variant: "default" });
        router.push("/home");
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "验证失败";
        setError(msg); setOtp(""); previousOtpLengthRef.current = 0;
        toast({ title: "登录失败", description: msg, variant: "destructive" });
        otpInputRef.current?.focus();
      } finally { setIsLoading(false); }
    } else {
      // Register flow
      setIsLoading(true); setError(""); setIsVerifyingOtp(true);
      try {
        await api.verifyRegisterCode(email.trim(), otp);
        setStep("profile"); setIsVerifyingOtp(false);
        toast({ title: "验证码校验成功", description: "现在可以设置用户名和密码了。" });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "验证码校验失败";
        setError(msg); setOtp(""); previousOtpLengthRef.current = 0; setIsVerifyingOtp(false);
        toast({ title: "验证码错误", description: msg, variant: "destructive" });
        otpInputRef.current?.focus();
      } finally { setIsLoading(false); }
    }
  };

  // Resend code
  const handleResend = async () => {
    if (seconds > 0) return;
    setIsLoading(true); setError("");
    try {
      const fn = mode === "login" ? api.sendLoginCode : api.sendRegisterCode;
      const resp = await fn(email.trim());
      setOtp(""); setDebugCode(resp.debugCode ?? ""); previousOtpLengthRef.current = 0; setSeconds(32); otpInputRef.current?.focus();
      toast({ title: "验证码已重新发送", description: resp.debugCode ? `本地调试验证码：${resp.debugCode}` : "新的验证码已准备好。" });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "重新发送失败");
    } finally { setIsLoading(false); }
  };

  // ── Register: create account ──
  const canCreateAccount = username.trim().length >= 2 && PASSWORD_RULE.test(password) && !isLoading;
  const handleCreateAccount = async () => {
    if (!canCreateAccount) return;
    setIsLoading(true); setError("");
    try {
      const resp = await api.register(username.trim(), email.trim(), password, otp);
      localStorage.setItem("token", resp.token ?? "");
      localStorage.setItem("user", JSON.stringify(resp.user ?? null));
      toast({ title: "注册成功", description: `欢迎你，${username.trim()}。`, variant: "default" });
      router.push("/home");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "注册失败");
    } finally { setIsLoading(false); }
  };

  const handleBack = () => { setError(""); setOtp(""); setDebugCode(""); if (mode === "register" && step === "profile") setStep("otp"); else if (mode === "register") setStep("email"); else setLoginStep("email"); };

  const cardClass = `signup-auth-card ${slideOut ? "auth-card-slide-out" : "auth-card-slide-in"}`;
  const showOtp = (mode === "login" && loginStep === "otp") || (mode === "register" && step === "otp");
  const showEmail = (mode === "login" && (loginStep === "email" || loginStep === "password")) || (mode === "register" && step === "email");

  // ══════════ RENDER ══════════
  return (
    <main className="signup-page-shell">
      <div className="signup-page-blur" />
      <section className={cardClass}>
        <header className="signup-topbar">
          <Link href="/" className="signup-home-link" aria-label="回到首页"><BrandMark /></Link>
          <a href="mailto:support@example.com" className="signup-support-link">支持</a>
        </header>

        <div className="signup-back-row">
          {showEmail ? (<div className="signup-back-spacer" />) : (
            <button type="button" className="signup-back-button" onClick={handleBack} aria-label="返回"><IconArrowLeft /></button>
          )}
        </div>

        {/* ═══ EMAIL STEP ═══ */}
        {showEmail && (
          <div className="signup-content signup-content-email" key="email-step">
            <div className="signup-content-stage">
              <section className="signup-content-panel signup-content-panel-email panel-active">
                <div className="signup-email-panel">
                  <p className="signup-eyebrow">{mode === "login" ? "登录账号" : "创建账号"}</p>
                  <label ref={emailWrapRef} className="signup-hero-input-wrap">
                    <span ref={emailMeasureRef} className="signup-hero-input-measure" aria-hidden="true">{email || "name@example.com"}</span>
                    <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="signup-hero-input" style={{ fontSize: `${emailFontSize}px` }} placeholder="name@example.com" autoComplete="email" />
                  </label>

                  {/* Password login fields */}
                  {mode === "login" && loginMethod === "password" && (
                    <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 12 }}>
                      <div className="signup-field-group">
                        <span className="signup-field-label">密码</span>
                        <div className="signup-password-row">
                          <input type={loginShowPwd ? "text" : "password"} value={loginPassword} onChange={e => setLoginPassword(e.target.value)} className="signup-password-input" placeholder="输入密码" autoComplete="current-password" />
                          <button type="button" className="signup-icon-button" onClick={() => setLoginShowPwd(v => !v)} aria-label={loginShowPwd ? "隐藏密码" : "显示密码"}>{loginShowPwd ? <EyeOff /> : <Eye />}</button>
                        </div>
                      </div>
                    </div>
                  )}

                  {error ? <div className="signup-error-banner">{error}</div> : null}

                  {/* Login: show password login button or send code button */}
                  {mode === "login" && loginMethod === "password" ? (
                    <button type="button" className="signup-primary-button" onClick={handlePasswordLogin} disabled={!canLoginPassword}>
                      {isLoading ? "登录中..." : "登录"}
                    </button>
                  ) : (
                    <button type="button" className="signup-primary-button" onClick={mode === "login" ? handleLoginSendCode : handleRegisterSendCode} disabled={!canSendCode}>
                      {isLoading ? "发送中..." : "下一步"}
                    </button>
                  )}

                  {/* Login method toggle */}
                  {mode === "login" && (
                    <div className="auth-switch-row" style={{ marginTop: 14 }}>
                      <button type="button" className="auth-switch-link" onClick={() => { setLoginMethod(loginMethod === "code" ? "password" : "code"); setError(""); }}>
                        {loginMethod === "code" ? "密码登录" : "验证码登录"}
                      </button>
                    </div>
                  )}

                  <div className="auth-switch-row">
                    <span>{mode === "login" ? "还没有账号？" : "已有账号？"}</span>
                    <button type="button" className="auth-switch-link" onClick={() => switchMode(mode === "login" ? "register" : "login")}>
                      {mode === "login" ? "创建账号" : "立即登录"}
                      <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ═══ OTP STEP ═══ */}
        {showOtp && (
          <div className={`signup-content signup-content-otp`} key="otp-step">
            <div className="signup-content-stage">
              <section className="signup-content-panel signup-content-panel-otp panel-active">
                <div className="signup-otp-layout">
                  <div className="signup-otp-copy">
                    <h1>{mode === "login" ? "验证登录" : "验证邮箱"}</h1>
                    <p>我们已向 {formatEmailPreview(email)} 发送了 6 位验证码</p>
                    {debugCode ? <p className="signup-debug-code">本地调试验证码：{debugCode}</p> : null}
                    {error ? <div className="signup-error-banner">{error}</div> : null}
                    <button type="button" className="signup-otp-resend-button" onClick={handleResend} disabled={seconds > 0 || isLoading}>
                      {seconds > 0 ? `${String(seconds).padStart(2, "0")} 秒后可重新发送` : isLoading ? "发送中..." : "重新发送验证码"}
                    </button>
                  </div>
                  <div className="signup-otp-panel">
                    <label className="signup-otp-visual" onClick={() => otpInputRef.current?.focus()}>
                      <input ref={otpInputRef} type="text" inputMode="numeric" autoComplete="one-time-code" className="signup-otp-hidden-input" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} />
                      <div className="signup-otp-slots" aria-hidden="true">{otpSlots.map((c, i) => (<span key={`${i}-${c || "blank"}`} className="signup-otp-char">{c.trim() || "0"}</span>))}</div>
                      <div className="signup-otp-line"><span /><strong /><span /></div>
                    </label>
                    <p className="signup-otp-status">{isLoading ? (mode === "login" ? "正在验证..." : "正在校验验证码...") : "输入 6 位数字完成验证。"}</p>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ═══ REGISTER: PROFILE STEP ═══ */}
        {mode === "register" && step === "profile" && (
          <div className={`signup-content signup-content-profile`} key="profile-step">
            <div className="signup-content-stage">
              <section className="signup-content-panel signup-content-panel-profile panel-active">
                <div className="signup-profile-panel">
                  <h1>设置账号信息</h1>
                  <p>为 {formatEmailPreview(email)} 设置用户名和密码</p>
                  <div className="signup-profile-form">
                    <label className="signup-field-group">
                      <span className="signup-field-label">用户名</span>
                      <input type="text" value={username} onChange={e => { setUsername(e.target.value); setHasEditedUsername(true); }} className="signup-inline-input" placeholder="设置用户名" autoComplete="username" />
                    </label>
                    <label className="signup-field-group">
                      <span className="signup-field-label">密码</span>
                      <div className="signup-password-row">
                        <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} className="signup-password-input" placeholder="设置密码" autoComplete="new-password" />
                        <button type="button" className="signup-icon-button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "隐藏密码" : "显示密码"}>{showPassword ? <EyeOff /> : <Eye />}</button>
                      </div>
                    </label>
                  </div>
                  <p className="signup-password-rule-text">至少 8 位，且需包含字母、数字和符号。</p>
                  {error ? <div className="signup-error-banner">{error}</div> : null}
                  <button type="button" className="signup-primary-button" onClick={handleCreateAccount} disabled={!canCreateAccount}>{isLoading ? "创建中..." : "完成注册"}</button>
                </div>
              </section>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
