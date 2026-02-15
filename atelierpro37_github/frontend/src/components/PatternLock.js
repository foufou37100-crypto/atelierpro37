import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { RotateCcw } from 'lucide-react';

// 3x3 grid pattern lock component
export const PatternLock = ({ value, onChange, minDots = 3 }) => {
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [selectedDots, setSelectedDots] = useState([]);
  const [currentPos, setCurrentPos] = useState(null);

  // Dot positions (0-8, left to right, top to bottom)
  const dotSize = 280;
  const padding = 40;
  const spacing = (dotSize - padding * 2) / 2;

  const dots = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      dots.push({
        id: row * 3 + col,
        x: padding + col * spacing,
        y: padding + row * spacing
      });
    }
  }

  // Parse value to selected dots
  useEffect(() => {
    if (value) {
      const parsed = value.split('-').map(Number).filter(n => !isNaN(n));
      setSelectedDots(parsed);
    } else {
      setSelectedDots([]);
    }
  }, [value]);

  const getMousePos = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }, []);

  const getDotAtPosition = useCallback((pos) => {
    const hitRadius = 30;
    for (const dot of dots) {
      const dist = Math.sqrt(Math.pow(pos.x - dot.x, 2) + Math.pow(pos.y - dot.y, 2));
      if (dist < hitRadius) {
        return dot.id;
      }
    }
    return null;
  }, [dots]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw lines between selected dots
    if (selectedDots.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = '#007AFF';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const firstDot = dots.find(d => d.id === selectedDots[0]);
      ctx.moveTo(firstDot.x, firstDot.y);

      for (let i = 1; i < selectedDots.length; i++) {
        const dot = dots.find(d => d.id === selectedDots[i]);
        ctx.lineTo(dot.x, dot.y);
      }

      ctx.stroke();
    }

    // Draw line to current position while drawing
    if (isDrawing && currentPos && selectedDots.length > 0) {
      const lastDot = dots.find(d => d.id === selectedDots[selectedDots.length - 1]);
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(0, 122, 255, 0.5)';
      ctx.lineWidth = 3;
      ctx.moveTo(lastDot.x, lastDot.y);
      ctx.lineTo(currentPos.x, currentPos.y);
      ctx.stroke();
    }

    // Draw dots
    dots.forEach((dot) => {
      const isSelected = selectedDots.includes(dot.id);
      
      // Outer circle
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, isSelected ? 18 : 14, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? '#007AFF' : '#E5E5EA';
      ctx.fill();

      // Inner circle for selected
      if (isSelected) {
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = 'white';
        ctx.fill();
      }
    });
  }, [selectedDots, isDrawing, currentPos, dots]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  const handleStart = (e) => {
    e.preventDefault();
    const pos = getMousePos(e);
    const dotId = getDotAtPosition(pos);
    
    setIsDrawing(true);
    setCurrentPos(pos);
    
    if (dotId !== null) {
      setSelectedDots([dotId]);
    } else {
      setSelectedDots([]);
    }
  };

  const handleMove = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    
    const pos = getMousePos(e);
    setCurrentPos(pos);
    
    const dotId = getDotAtPosition(pos);
    if (dotId !== null && !selectedDots.includes(dotId)) {
      setSelectedDots(prev => [...prev, dotId]);
    }
  };

  const handleEnd = () => {
    setIsDrawing(false);
    setCurrentPos(null);
    
    if (selectedDots.length >= minDots) {
      onChange(selectedDots.join('-'));
    } else if (selectedDots.length > 0) {
      // Not enough dots, reset
      setSelectedDots([]);
      onChange('');
    }
  };

  const reset = () => {
    setSelectedDots([]);
    onChange('');
  };

  return (
    <div className="pattern-lock-container">
      <canvas
        ref={canvasRef}
        width={dotSize}
        height={dotSize}
        className="w-full aspect-square cursor-pointer touch-none"
        onMouseDown={handleStart}
        onMouseMove={handleMove}
        onMouseUp={handleEnd}
        onMouseLeave={handleEnd}
        onTouchStart={handleStart}
        onTouchMove={handleMove}
        onTouchEnd={handleEnd}
      />
      <div className="flex items-center justify-between mt-4">
        <p className="text-sm text-[#86868B]">
          {selectedDots.length > 0 
            ? `${selectedDots.length} point(s) connecté(s)` 
            : `Minimum ${minDots} points`}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={reset}
          className="text-[#007AFF]"
        >
          <RotateCcw className="w-4 h-4 mr-1" />
          Réinitialiser
        </Button>
      </div>
    </div>
  );
};

export default PatternLock;
