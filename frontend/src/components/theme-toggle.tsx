import {useEffect,useState} from 'react';
import {Moon,Sun} from 'lucide-react';
import {Button} from './ui/button';
export function ThemeToggle(){const [dark,setDark]=useState(()=>document.documentElement.classList.contains('dark'));useEffect(()=>{document.documentElement.classList.toggle('dark',dark);try{localStorage.setItem('knovara-theme',dark?'dark':'light')}catch{}},[dark]);return <Button variant="outline" size="icon" onClick={()=>setDark(v=>!v)} aria-label={dark?'Switch to light mode':'Switch to dark mode'}>{dark?<Sun size={18}/>:<Moon size={18}/>}</Button>}
