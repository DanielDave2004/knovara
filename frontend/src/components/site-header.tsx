import type {ReactNode} from 'react';
import {Brand} from './brand';
export function SiteHeader({leading,navigation,actions,children}:{leading?:ReactNode;navigation?:ReactNode;actions:ReactNode;children?:ReactNode}){
 return <header className="sticky top-0 z-30 border-b border-border bg-background"><div className="relative flex h-14 w-full items-center justify-between gap-2 px-4 md:px-5"><div className="flex min-w-0 shrink-0 items-center gap-2"><Brand/>{leading}</div>{navigation&&<div className="hidden md:flex flex-1 justify-center">{navigation}</div>}<div className="flex shrink-0 items-center gap-2 sm:gap-3">{actions}</div></div>{children}</header>
}
