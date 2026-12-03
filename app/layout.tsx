import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/contexts/app-context";

export const metadata: Metadata = {
  title: "INU 기초교육원 교양 교과목",
  description: "인천대학교 교양 과목을 검색하고 나만의 시간표 후보를 장바구니에 담아보세요.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko" data-scroll-behavior="smooth"><body><AppProvider>{children}</AppProvider></body></html>;
}
