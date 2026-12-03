import {useEffect,useState} from 'react';
import {Moon,Sun} from 'lucide-react';
import {Button} from './ui/button';
import {applyTheme,readTheme,saveTheme} from '@/lib/preferences';
export function ThemeToggle(){const [dark,setDark]=useState(()=>document.documentElement.classList.contains('dark'));useEffect(()=>{const media=matchMedia('(prefers-color-scheme: dark)');const sync=()=>{applyTheme(readTheme());setDark(document.documentElement.classList.contains('dark'))};sync();media.addEventListener('change',sync);window.addEventListener('knovara-theme-change',sync);window.addEventListener('storage',sync);return()=>{media.removeEventListener('change',sync);window.removeEventListener('knovara-theme-change',sync);window.removeEventListener('storage',sync)}},[]);return <Button variant="outline" size="icon" onClick={()=>saveTheme(dark?'light':'dark')} aria-label={dark?'Switch to light mode':'Switch to dark mode'}>{dark?<Sun size={18}/>:<Moon size={18}/>}</Button>}
