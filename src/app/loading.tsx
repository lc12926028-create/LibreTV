// 站内切页加载提示（与开屏同风格，MoonTVPlus 同步项）
export default function Loading() {
  return (
    <div
      aria-hidden="true"
      style={{
        minHeight: '60vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
      }}
    >
      <style>{`@keyframes ltv-load-slide{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}`}</style>
      <div style={{ fontSize: 44, lineHeight: 1 }}>🍿</div>
      <div style={{ fontSize: 15, opacity: 0.85 }}>正在换一盘片子，稍等一下…</div>
      <div
        style={{
          width: 'min(240px,60vw)',
          height: 6,
          borderRadius: 999,
          background: 'rgba(127,140,160,.25)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: '40%',
            borderRadius: 999,
            background: 'linear-gradient(90deg,#2563eb,#00b8e6,#33d6ff)',
            animation: 'ltv-load-slide 1.1s ease-in-out infinite',
          }}
        />
      </div>
    </div>
  );
}
