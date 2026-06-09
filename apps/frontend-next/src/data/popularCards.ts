export type PopularCard = {
  id: string;
  tag: string;
  subtitle: string;
  title: string;
  image: string;
};

/** 热门内容卡片数据（可替换为真实 CMS / API） */
export const popularCards: PopularCard[] = [
  {
    id: "1",
    tag: "视觉",
    subtitle: "Quiet Control",
    title: "Signal Drift",
    image:
      "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=900&h=1200&fit=crop",
  },
  {
    id: "2",
    tag: "前端",
    subtitle: "Quiet Control",
    title: "Signal Drift",
    image:
      "https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=900&h=1200&fit=crop",
  },
  {
    id: "3",
    tag: "设计",
    subtitle: "Quiet Control",
    title: "Signal Drift",
    image:
      "https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=900&h=1200&fit=crop",
  },
  {
    id: "4",
    tag: "AI",
    subtitle: "Quiet Control",
    title: "Signal Drift",
    image:
      "https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=900&h=1200&fit=crop",
  },
];

export const popularTagList = [
  "全部",
  "视觉",
  "前端",
  "设计",
  "AI",
] as const;
