import type {ReactNode} from 'react';
import {Brand} from './brand';
import {NavLink,useLocation} from 'react-router-dom';
import {Home} from 'lucide-react';
export function SiteHeader({leading,navigation,actions,children,pageTitle}:{leading?:ReactNode;navigation?:ReactNode;actions:ReactNode;children?:ReactNode;pageTitle?:string}){
 const {pathname}=useLocation();
 return <header className="sticky top-0 z-30 border-b border-border bg-background"><div className="relative flex h-14 w-full items-center justify-between gap-1 px-2 sm:gap-2 sm:px-4 md:px-5"><div className="flex min-w-0 items-center gap-1 sm:gap-2"><Brand/>{leading}{!pageTitle&&pathname==='/'&&<NavLink to="/" end aria-label="Home" title="Home" onClick={()=>window.scrollTo({top:0,behavior:'auto'})} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-accent px-2 text-sm font-medium text-primary transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-primary"><Home size={16} aria-hidden="true"/><span className="hidden sm:inline">Home</span></NavLink>}{pageTitle&&<span className="min-w-0 truncate border-l border-border pl-2 text-xs font-medium text-foreground sm:pl-3 sm:text-sm" title={pageTitle}>{pageTitle}</span>}</div>{navigation&&<div className="hidden md:flex flex-1 justify-center">{navigation}</div>}<div className="flex shrink-0 items-center gap-1 sm:gap-3">{actions}</div></div>{children}</header>
}
