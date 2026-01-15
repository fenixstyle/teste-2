import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
}

export const Button: React.FC<ButtonProps> = ({ children, variant = 'primary', className = '', ...props }) => {
  const baseStyles = "px-6 py-2 rounded border-2 font-bold transition-all duration-200 rpg-font uppercase tracking-widest";
  
  const variants = {
    primary: "bg-amber-700 border-amber-500 text-amber-100 hover:bg-amber-600 hover:border-amber-400 shadow-[0_0_10px_rgba(180,83,9,0.5)]",
    secondary: "bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700 hover:border-slate-400",
    danger: "bg-red-900 border-red-700 text-red-100 hover:bg-red-800 hover:border-red-500"
  };

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${className} disabled:opacity-50 disabled:cursor-not-allowed`}
      {...props}
    >
      {children}
    </button>
  );
};