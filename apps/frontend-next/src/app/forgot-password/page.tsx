"use client";
import { useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, ArrowLeft, Mail, Lock, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/services/api";
import { useRouter } from "next/navigation"
import Link from "next/link";
import { cn } from "@/lib/utils";

const forgotSchema = z.object({
  email: z.string().email({ message: "请输入有效的邮箱地址" }),
});

const verifySchema = z.object({
  code: z.string().length(6, { message: "验证码必须是6位数字" }),
});

const resetSchema = z.object({
  password: z.string().min(6, { message: "密码至少需要6个字符" }),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "两次密码输入不一致",
  path: ["confirmPassword"],
});

type ForgotStep = "email" | "verify" | "reset";

const ForgotPassword = () => {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState<ForgotStep>("email");
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const emailForm = useForm<{ email: string }>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  const verifyForm = useForm<{ code: string }>({
    resolver: zodResolver(verifySchema),
    defaultValues: { code: "" },
  });

  const resetForm = useForm<{ password: string; confirmPassword: string }>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const handleEmailSubmit = async (values: { email: string }) => {
    setIsLoading(true);
    try {
      const response = await api.forgotPassword(values.email);
      if (response.success) {
        setEmail(values.email);
        setStep("verify");
        toast({
          title: "验证码已发送",
          description: "请查收您的邮箱，获取6位验证码",
          variant: "default",
        });
      } else {
        throw new Error(response.message || "发送失败");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "发送验证码失败，请重试";
      toast({
        title: "发送失败",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifySubmit = async (values: { code: string }) => {
    setIsLoading(true);
    try {
      const response = await api.verifyCode(email, values.code);
      if (response.success) {
        setStep("reset");
        toast({
          title: "验证成功",
          description: "请设置您的新密码",
          variant: "default",
        });
      } else {
        throw new Error(response.message || "验证码错误");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "验证码错误，请重试";
      toast({
        title: "验证失败",
        description: message,
        variant: "destructive",
      });
      verifyForm.reset();
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetSubmit = async (values: { password: string; confirmPassword: string }) => {
    setIsLoading(true);
    try {
      const response = await api.resetPassword(email, values.password);
      if (response.success) {
        toast({
          title: "密码重置成功",
          description: "请使用新密码登录",
          variant: "default",
        });
        router.push("/login");
      } else {
        throw new Error(response.message || "重置失败");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "密码重置失败，请重试";
      toast({
        title: "重置失败",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const stepIndicators = [
    { key: "email", label: "输入邮箱", icon: Mail },
    { key: "verify", label: "验证身份", icon: ShieldCheck },
    { key: "reset", label: "重置密码", icon: Lock },
  ];

  const currentStepIndex = stepIndicators.findIndex(s => s.key === step);

  return (
    <div
      className={cn(
        "fixed inset-0 z-[100] min-h-svh max-h-svh overflow-hidden",
        "grid grid-cols-1 bg-background lg:grid-cols-2",
      )}
    >
      {/* Left Content Section */}
      <div
        className={cn(
          "relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex",
          "bg-gradient-to-br from-amber-400 via-orange-500 to-red-500",
          "dark:from-amber-600 dark:via-orange-700 dark:to-red-700 dark:text-white",
        )}
      >
        <div className="relative z-20">
          <Link
            to="/"
            className="flex items-center gap-2 text-lg font-semibold text-inherit no-underline"
          >
            <img
              src="/Logo.png"
              alt="Logo"
              width={32}
              height={32}
              className="rounded-lg bg-white/10 p-1 backdrop-blur-sm"
            />
            <span>个人博客</span>
          </Link>
        </div>

        <div className="relative z-20 space-y-6">
          <h2 className="text-4xl font-bold leading-tight">
            找回您的<br />账号密码
          </h2>
          <p className="text-lg text-white/80">
            按照以下步骤，安全快捷地重置您的密码
          </p>
          
          <div className="space-y-4 mt-8">
            {stepIndicators.map((s, idx) => {
              const Icon = s.icon;
              const isActive = idx === currentStepIndex;
              const isCompleted = idx < currentStepIndex;
              
              return (
                <div 
                  key={s.key}
                  className={cn(
                    "flex items-center gap-4 p-3 rounded-lg transition-all duration-300",
                    isActive && "bg-white/20 backdrop-blur-sm",
                    isCompleted && "bg-green-500/20",
                  )}
                >
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center",
                    isActive && "bg-white text-orange-500",
                    isCompleted && "bg-green-500 text-white",
                    !isActive && !isCompleted && "bg-white/20 text-white/60"
                  )}>
                    {isCompleted ? (
                      <span className="text-lg">✓</span>
                    ) : (
                      <Icon className="w-5 h-5" />
                    )}
                  </div>
                  <span className={cn(
                    "font-medium",
                    isActive && "text-white",
                    !isActive && "text-white/60"
                  )}>
                    {idx + 1}. {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-20 flex items-center gap-8 text-sm text-white/60">
          <span>© 2024 个人博客</span>
        </div>

        <div
          className="pointer-events-none absolute inset-0 z-0 bg-[length:20px_20px]"
          style={{
            backgroundImage: `
              linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)
            `,
          }}
          aria-hidden
        />
        <div className="pointer-events-none absolute -right-20 -top-20 z-0 size-64 rounded-full bg-yellow-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 -bottom-20 z-0 size-96 rounded-full bg-red-400/20 blur-3xl" />
      </div>

      {/* Right Form Section */}
      <div className="flex items-center justify-center overflow-y-auto bg-background p-8">
        <div className="w-full max-w-[420px]">
          <div className="mb-8">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6"
            >
              <ArrowLeft className="w-4 h-4" />
              返回登录
            </Link>
            
            <div className="mb-6 flex justify-center lg:hidden">
              <div className="flex gap-2">
                {stepIndicators.map((s, idx) => (
                  <div
                    key={s.key}
                    className={cn(
                      "w-3 h-3 rounded-full transition-all",
                      idx <= currentStepIndex ? "bg-orange-500" : "bg-gray-300"
                    )}
                  />
                ))}
              </div>
            </div>

            <div className="text-center mb-8">
              <h1 className="mb-2 text-3xl font-bold tracking-tight">
                {step === "email" && "找回密码"}
                {step === "verify" && "输入验证码"}
                {step === "reset" && "设置新密码"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {step === "email" && "请输入您注册时使用的邮箱地址"}
                {step === "verify" && "我们已向您的邮箱发送了6位验证码"}
                {step === "reset" && "请输入您的新密码"}
              </p>
            </div>
          </div>

          {/* Step 1: Email */}
          {step === "email" && (
            <form onSubmit={emailForm.handleSubmit(handleEmailSubmit)} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium">
                  邮箱地址
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  autoComplete="off"
                  {...emailForm.register("email")}
                  className="h-12 w-full rounded-xl border-border/60 bg-background focus-visible:border-primary"
                />
                {emailForm.formState.errors.email && (
                  <p className="text-sm text-destructive">
                    {emailForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <InteractiveHoverButton
                type="submit"
                text={isLoading ? "发送中..." : "发送验证码"}
                className="h-12 w-full text-base font-medium bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600"
                disabled={isLoading}
              />
            </form>
          )}

          {/* Step 2: Verify Code */}
          {step === "verify" && (
            <form onSubmit={verifyForm.handleSubmit(handleVerifySubmit)} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="code" className="text-sm font-medium">
                  验证码
                </Label>
                <Input
                  id="code"
                  type="text"
                  placeholder="请输入6位验证码"
                  maxLength={6}
                  autoComplete="off"
                  {...verifyForm.register("code")}
                  className="h-14 w-full rounded-xl border-border/60 bg-background text-center text-2xl tracking-[0.5em] font-mono focus-visible:border-primary"
                />
                {verifyForm.formState.errors.code && (
                  <p className="text-sm text-destructive">
                    {verifyForm.formState.errors.code.message}
                  </p>
                )}
                <p className="text-xs text-muted-foreground text-center mt-2">
                  验证码已发送至：{email}
                </p>
              </div>

              <InteractiveHoverButton
                type="submit"
                text={isLoading ? "验证中..." : "验证"}
                className="h-12 w-full text-base font-medium bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600"
                disabled={isLoading}
              />
              
              <button
                type="button"
                onClick={() => emailForm.handleSubmit(handleEmailSubmit)({})}
                className="w-full text-sm text-muted-foreground hover:text-foreground"
              >
                没收到验证码？重新发送
              </button>
            </form>
          )}

          {/* Step 3: Reset Password */}
          {step === "reset" && (
            <form onSubmit={resetForm.handleSubmit(handleResetSubmit)} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium">
                  新密码
                </Label>
                <div className="relative w-full">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    {...resetForm.register("password")}
                    className="h-12 w-full rounded-xl border-border/60 bg-background pr-10 focus-visible:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
                {resetForm.formState.errors.password && (
                  <p className="text-sm text-destructive">
                    {resetForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-sm font-medium">
                  确认新密码
                </Label>
                <div className="relative w-full">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="••••••••"
                    {...resetForm.register("confirmPassword")}
                    className="h-12 w-full rounded-xl border-border/60 bg-background pr-10 focus-visible:border-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showConfirmPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                  </button>
                </div>
                {resetForm.formState.errors.confirmPassword && (
                  <p className="text-sm text-destructive">
                    {resetForm.formState.errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <InteractiveHoverButton
                type="submit"
                text={isLoading ? "重置中..." : "确认重置密码"}
                className="h-12 w-full text-base font-medium bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600"
                disabled={isLoading}
              />
            </form>
          )}

          <div className="mt-8 text-center text-sm text-muted-foreground">
            想起密码了？{" "}
            <Link href="/login" className="font-medium text-foreground hover:underline">
              返回登录
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
