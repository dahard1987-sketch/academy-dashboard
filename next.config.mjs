/** @type {import('next').NextConfig} */
// GitHub Pages 배포: 정적 export + 저장소 이름 경로(basePath)
const basePath = process.env.PAGES_BASE_PATH || "";

const nextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
};
export default nextConfig;
