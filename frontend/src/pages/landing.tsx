import {Link} from 'react-router-dom';
import {ArrowRight,BookOpen,FileText,Sparkles,ChartNoAxesColumnIncreasing,CheckCircle2,Menu,ChevronRight,Library,Timer,SlidersHorizontal,Upload,ClipboardList} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import {Brand} from '@/components/brand';
import {SiteHeader} from '@/components/site-header';
import {ThemeToggle} from '@/components/theme-toggle';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
import {lockModalScroll} from '@/lib/modal-scroll';

const features = [
  {icon: Library, title: 'Your Document Library', description: 'Keep your PDFs, Word documents and PowerPoint presentations in one private workspace.', detail: 'Read and reuse your materials'},
  {icon: Sparkles, title: 'Quizzes from Your Notes', description: 'Generate practice questions from the learning material you provide.', detail: 'Source-based questions'},
  {icon: SlidersHorizontal, title: 'Choose How You Practise', description: 'Set the question types and number of questions before generating a quiz.', detail: 'Custom quiz settings'},
  {icon: BookOpen, title: 'Read Without Switching Apps', description: 'Scroll through PDFs and Word documents, or navigate PowerPoint slides in the built-in reader.', detail: 'PDF · DOCX · PPTX'},
  {icon: Timer, title: 'Practice and Exam Modes', description: 'Review answers as you practise or challenge yourself with a timed assessment.', detail: 'Study at your own pace'},
  {icon: ChartNoAxesColumnIncreasing, title: 'See Your Progress', description: 'Review previous attempts, compare scores and identify subjects that need more attention.', detail: 'History and analytics'},
];
const steps = [
  {icon: Upload, title: 'Choose Your Material', description: 'Upload a PDF, DOCX or PPTX, or select a document from My Library.', preview: <div className="flex flex-wrap gap-2 font-mono text-xs"><span className="rounded-sm border border-red-500/30 bg-red-500/10 px-2 py-1 text-red-700 dark:text-red-300">PDF</span><span className="rounded-sm border border-blue-500/30 bg-blue-500/10 px-2 py-1 text-blue-700 dark:text-blue-300">DOCX</span><span className="rounded-sm border border-orange-500/30 bg-orange-500/10 px-2 py-1 text-orange-700 dark:text-orange-300">PPTX</span></div>},
  {icon: SlidersHorizontal, title: 'Set Up Your Quiz', description: 'Choose the question formats and question count, then generate your quiz.', preview: <div className="flex flex-wrap gap-2 text-xs text-muted-foreground"><span className="rounded-sm border border-border bg-background px-2 py-1">Multiple Choice</span><span className="rounded-sm border border-border bg-background px-2 py-1 font-mono">10 Questions</span></div>},
  {icon: ClipboardList, title: 'Practise and Review', description: 'Take your quiz, check the explanations and track your results in Analytics.', preview: <div className="flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 size={15} className="text-primary"/><span>Answer Review</span><span aria-hidden="true">·</span><span>Progress History</span></div>},
];

export function Landing(){
  const [open,setOpen]=useState(false);
  const drawerRef=useRef<HTMLDivElement>(null);
  const menuButtonRef=useRef<HTMLButtonElement>(null);
  const closeButtonRef=useRef<HTMLButtonElement>(null);

  useEffect(()=>{
    if(!open) return;
    const unlock=lockModalScroll();
    const previous=document.activeElement;
    closeButtonRef.current?.focus({preventScroll:true});
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault(); setOpen(false);}};
    window.addEventListener('keydown',key);
    return ()=>{unlock(); window.removeEventListener('keydown',key); if(menuButtonRef.current) menuButtonRef.current.focus({preventScroll:true}); else if(previous instanceof HTMLElement && previous.isConnected) previous.focus({preventScroll:true});};
  },[open]);

  const closeMenu=()=>setOpen(false);

  return <div className="kn-landing">
    <SiteHeader
      contained
      navigation={<nav className="flex gap-4 text-sm text-muted-foreground" aria-label="Main navigation"><a href="#features">Features</a><a href="#how-it-works">How It Works</a></nav>}
      actions={<>
        <ThemeToggle/>
        <Button asChild variant="ghost" className="hidden md:inline-flex"><Link to="/login">Log In</Link></Button>
        <Button asChild className="hidden md:inline-flex"><Link to="/signup">Get Started</Link></Button>
        <Button ref={menuButtonRef} variant="ghost" size="icon" className="md:hidden" aria-label="Toggle navigation" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Menu/></Button>
      </>}
    >
      <div aria-hidden="true" onClick={closeMenu} className={`fixed inset-0 z-40 bg-black/45 transition-opacity duration-200 motion-reduce:transition-none md:hidden ${open?'opacity-100':'pointer-events-none opacity-0'}`}/>
      <div ref={drawerRef} className={`fixed inset-y-0 left-0 z-50 w-[min(21rem,calc(100vw-2.75rem))] border-r border-border bg-background transition-transform duration-200 ease-in-out motion-reduce:transition-none md:hidden ${open?'translate-x-0':'-translate-x-full'}`}>
        <div className="relative border-b border-border px-4 py-4"><Brand/><button ref={closeButtonRef} type="button" aria-label="Close navigation" onClick={closeMenu} className="absolute right-0 top-14 z-10 grid size-8 translate-x-1/2 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-lg shadow-black/20 transition-colors duration-150 hover:border-primary hover:text-primary"><ChevronRight size={16}/></button></div>
        <nav className="grid gap-2 p-4 text-sm" aria-label="Mobile navigation">
          <Link className="rounded-md border border-transparent px-3 py-2.5 hover:border-border hover:bg-muted" to="/" onClick={()=>{closeMenu();window.scrollTo({top:0,behavior:'auto'});}}>Home</Link>
          <a className="rounded-md border border-transparent px-3 py-2.5 hover:border-border hover:bg-muted" href="#features" onClick={closeMenu}>Features</a>
          <a className="rounded-md border border-transparent px-3 py-2.5 hover:border-border hover:bg-muted" href="#how-it-works" onClick={closeMenu}>How It Works</a>
          <div className="my-2 border-t border-border"/>
          <Button asChild variant="outline" className="h-11 w-full justify-between"><Link to="/login" onClick={closeMenu}><span>Log In</span><ArrowRight size={16}/></Link></Button>
          <Button asChild className="h-11 w-full justify-between"><Link to="/signup" onClick={closeMenu}><span>Sign Up</span><ArrowRight size={16}/></Link></Button>
        </nav>
      </div>
    </SiteHeader>

    <main>
      <section id="home" className="max-w-[80rem] mx-auto px-4 py-8 md:py-12 grid lg:grid-cols-[1.15fr_.85fr] gap-6 lg:gap-6 items-center">
        <div>
          <span className="inline-flex items-center gap-2 kn-meta border-b border-border pb-2"><BookOpen size={15}/> Built for Students</span>
          <h1 className="mt-3 text-[2.75rem] sm:text-[4rem] font-bold tracking-tight leading-[1.08]">Study your notes. <br/>Test what you know.</h1>
          <p className="mt-3 text-lg sm:text-xl leading-relaxed text-muted-foreground">Create practice quizzes from your lecture slides, notes and readings. Review the answers and track your results.</p>
          <div className="flex flex-wrap gap-3 mt-4"><Button asChild><Link to="/signup">Get Started <ArrowRight size={17}/></Link></Button><Button asChild variant="outline"><Link to="/login">Log In</Link></Button></div>
          <p className="mt-3 text-sm text-muted-foreground">PDF, Word and PowerPoint files supported.</p>
        </div>
        <Card className="p-4 sm:p-4"><div className="flex items-center justify-between"><span className="text-base font-semibold">Practice Preview</span><span className="kn-meta">Sample Quiz</span></div><div className="mt-3 rounded-lg bg-accent p-4"><div className="flex items-center gap-3"><FileText className="text-primary"/><div><p className="font-medium text-base">Computer Science Notes.pdf</p><p className="kn-meta">Illustrative learning material</p></div></div></div><div className="mt-3 flex justify-between kn-meta"><span>Question 1 of 5</span><span>20%</span></div><div className="h-2 bg-muted rounded-sm mt-2"><div className="h-full w-1/5 bg-primary rounded-sm"/></div><h2 className="text-lg font-semibold mt-3">Which data structure follows FIFO?</h2><div className="grid gap-2 mt-3">{['Stack','Queue','Tree','Graph'].map(s=><div key={s} className={`flex items-center justify-between p-3 rounded-lg border text-base ${s==='Queue'?'border-primary bg-primary/10 text-primary':'border-border'}`}>{s}{s==='Queue'&&<CheckCircle2 size={18}/>}</div>)}</div><p className="kn-meta mt-3">A queue processes items in first-in, first-out order.</p></Card>
      </section>
      <section id="features" aria-labelledby="features-title" className="scroll-mt-16 border-y border-border bg-card">
        <div className="mx-auto max-w-[80rem] px-4 py-8 md:py-10">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div><p className="kn-meta mb-1 font-medium uppercase text-primary">Features</p><h2 id="features-title" className="text-2xl font-bold tracking-tight">Everything you need to study</h2><p className="mt-1 text-sm text-muted-foreground">Your learning materials, quizzes and progress in one place.</p></div>
            <Button asChild variant="outline" className="self-start sm:self-auto"><Link to="/dashboard">Explore workspace <ArrowRight size={15}/></Link></Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({icon: Icon,title,description,detail}) => <article key={title} className="flex min-w-0 flex-col rounded-lg border border-border bg-background p-4 transition-colors duration-150 hover:border-primary/50"><div className="mb-3 flex size-9 items-center justify-center rounded-md border border-primary/15 bg-accent text-primary"><Icon size={19} aria-hidden="true"/></div><h3 className="text-base font-semibold">{title}</h3><p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{description}</p><p className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">{detail}</p></article>)}
          </div>
        </div>
      </section>
      <section id="how-it-works" aria-labelledby="workflow-title" className="scroll-mt-16 mx-auto max-w-[80rem] px-4 py-8 md:py-10">
        <div className="mb-4"><p className="kn-meta mb-1 font-medium uppercase text-primary">How It Works</p><h2 id="workflow-title" className="text-2xl font-bold tracking-tight">From document to practice in three steps</h2><p className="mt-1 text-sm text-muted-foreground">Start with what you already study. Knovara helps you turn it into a quiz.</p></div>
        <ol className="grid gap-3 md:grid-cols-3">{steps.map(({icon: Icon,title,description,preview},i) => <li key={title} className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-4"><div className="mb-3 flex items-center justify-between"><span className="font-mono text-xs font-semibold text-primary">STEP 0{i+1}</span><Icon size={19} className="text-primary" aria-hidden="true"/></div><h3 className="text-base font-semibold">{title}</h3><p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{description}</p><div className="mt-3 border-t border-border pt-3">{preview}</div></li>)}</ol>
        <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-lg border border-border bg-accent p-4 sm:flex-row sm:items-center"><div><h3 className="text-base font-semibold">Ready to create your first quiz?</h3><p className="mt-1 text-sm text-muted-foreground">Choose a study document to get started.</p></div><Button asChild><Link to="/create">Create a quiz <ArrowRight size={15}/></Link></Button></div>
      </section>
    </main>
    <footer className="border-t border-border bg-card"><div className="max-w-[80rem] mx-auto p-4 flex flex-wrap justify-between items-center gap-3"><Brand/><span className="kn-meta">Knovara · Study from your own materials</span></div></footer>
  </div>;
}
