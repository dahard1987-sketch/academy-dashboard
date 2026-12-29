/** 문장에서 눈여겨볼 말. 굵기만으로는 잘 안 보여서 색과 옅은 바탕을 함께 쓴다. 줄 높이는 그대로 */
export const Hot = ({ children }: { children: React.ReactNode }) => (
  <strong className="rounded-md bg-brand/10 box-decoration-clone px-1 py-0.5 font-extrabold text-brand-600">{children}</strong>
);
