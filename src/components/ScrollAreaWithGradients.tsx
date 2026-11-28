import React, { useRef, useState, useEffect, useCallback } from 'react';
import { cn } from '../lib/utils';

interface ScrollAreaWithGradientsProps {
  children: React.ReactNode;
  className?: string;
  containerClassName?: string;
  fadeColor?: string;
}

export default function ScrollAreaWithGradients({
  children,
  className = '',
  containerClassName = '',
  fadeColor = '#FAF8F3',
}: ScrollAreaWithGradientsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showTop, setShowTop] = useState(false);
  const [showBottom, setShowBottom] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    setShowTop(scrollTop > 10);
    setShowBottom(scrollHeight - scrollTop - clientHeight > 12);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    checkScroll();
    const observer = new ResizeObserver(checkScroll);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    window.addEventListener('resize', checkScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', checkScroll);
    };
  }, [checkScroll]);

  return (
    <div className={cn('relative flex-1 min-h-0 flex flex-col overflow-hidden', containerClassName)}>
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-0 left-0 right-0 h-6 z-20 transition-opacity duration-200',
          showTop ? 'opacity-100' : 'opacity-0'
        )}
        style={{ background: `linear-gradient(to bottom, ${fadeColor}, transparent)` }}
      />
      <div
        ref={scrollRef}
        onScroll={checkScroll}
        className={cn('flex-1 min-h-0 overflow-y-auto overflow-x-hidden', className)}
      >
        {children}
      </div>
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute bottom-0 left-0 right-0 h-8 z-20 transition-opacity duration-200',
          showBottom ? 'opacity-100' : 'opacity-0'
        )}
        style={{ background: `linear-gradient(to top, ${fadeColor}, transparent)` }}
      />
    </div>
  );
}
