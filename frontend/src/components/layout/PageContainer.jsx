export default function PageContainer({ children, className = '' }) {
  return (
    <div
      className={[
        'flex-1 w-full mx-auto',
        'px-4 pt-6 pb-24',
        'max-w-screen-sm',
        'lg:max-w-screen-xl',
        className,
      ].join(' ')}
    >
      {children}
    </div>
  );
}
