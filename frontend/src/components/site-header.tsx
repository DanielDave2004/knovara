import type {ReactNode} from 'react';
import {Brand} from './brand';
import {NavLink} from 'react-router-dom';
export function SiteHeader({leading,navigation,actions,children,pageTitle,contained=false}:{leading?:ReactNode;navigation?:ReactNode;actions:ReactNode;children?:ReactNode;pageTitle?:string;contained?:boolean}){
 return <header className="sticky top-0 z-30 border-b border-border bg-background"><div className={`relative flex h-14 w-full items-center justify-between gap-1 sm:gap-2 ${contained?'mx-auto max-w-[80rem] px-4':'px-2 sm:px-4 md:px-5'}`}><div className="flex min-w-0 items-center gap-1 sm:gap-2"><Brand/>{leading}{pageTitle&&<span className="min-w-0 truncate border-l border-border pl-2 text-xs font-medium text-foreground sm:pl-3 sm:text-sm" title={pageTitle}>{pageTitle}</span>}</div>{navigation&&<div className="hidden md:flex flex-1 justify-center">{!pageTitle&&<NavLink to="/" end onClick={()=>window.scrollTo({top:0,behavior:'auto'})} className="mr-4 text-sm text-muted-foreground transition-colors duration-150 hover:text-primary">Home</NavLink>}{navigation}</div>}<div className="flex shrink-0 items-center gap-1 sm:gap-3">{actions}</div></div>{children}</header>
}
