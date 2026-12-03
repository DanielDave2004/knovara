import {Link} from 'react-router-dom';
import {ArrowRight,BookOpen,FileText,Sparkles,ChartNoAxesColumnIncreasing,CheckCircle2,Menu,X,Library,Timer,SlidersHorizontal,Upload,ClipboardList} from 'lucide-react';
import {useState} from 'react';
import {Brand} from '@/components/brand';
import {SiteHeader} from '@/components/site-header';
import {ThemeToggle} from '@/components/theme-toggle';
import {Button} from '@/components/ui/button';
import {SampleQuiz} from '@/components/sample-quiz';
const features = [
  {icon: Library, title: 'Your document library', description: 'Keep your PDFs, Word documents and PowerPoint presentations in one private workspace.', detail: 'Read and reuse your materials'},
  {icon: Sparkles, title: 'Quizzes from your notes', description: 'Generate practice questions from the learning material you provide.', detail: 'Source-based questions'},
  {icon: SlidersHorizontal, title: 'Choose how you practise', description: 'Set the difficulty, question types and number of questions before generating a quiz.', detail: 'Custom quiz settings'},
  {icon: BookOpen, title: 'Read without switching apps', description: 'Scroll through PDFs and Word documents, or navigate PowerPoint slides in the built-in reader.', detail: 'PDF · DOCX · PPTX'},
  {icon: Timer, title: 'Practice and exam modes', description: 'Review answers as you practise or challenge yourself with a timed assessment.', detail: 'Study at your own pace'},
  {icon: ChartNoAxesColumnIncreasing, title: 'See your progress', description: 'Review previous attempts, compare scores and identify subjects that need more attention.', detail: 'History and analytics'},
];
const steps = [
  {icon: Upload, title: 'Choose your material', description: 'Upload a PDF, DOCX or PPTX, or select a document from My Library.', preview: <div className="flex flex-wrap gap-2 font-mono text-xs"><span className="rounded-sm border border-red-500/30 bg-red-500/10 px-2 py-1 text-red-700 dark:text-red-300">PDF</span><span className="rounded-sm border border-blue-500/30 bg-blue-500/10 px-2 py-1 text-blue-700 dark:text-blue-300">DOCX</span><span className="rounded-sm border border-orange-500/30 bg-orange-500/10 px-2 py-1 text-orange-700 dark:text-orange-300">PPTX</span></div>},
  {icon: SlidersHorizontal, title: 'Set up your quiz', description: 'Choose the question formats, difficulty and question count, then generate your quiz.', preview: <div className="flex flex-wrap gap-2 text-xs text-muted-foreground"><span className="rounded-sm border border-border bg-background px-2 py-1">Multiple choice</span><span className="rounded-sm border border-border bg-background px-2 py-1">Medium</span><span className="rounded-sm border border-border bg-background px-2 py-1 font-mono">10 questions</span></div>},
  {icon: ClipboardList, title: 'Practise and review', description: 'Take your quiz, check the explanations and track your results in Analytics.', preview: <div className="flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 size={15} className="text-primary"/><span>Answer review</span><span aria-hidden="true">·</span><span>Progress history</span></div>},
];
export function Landing(){const [open,setOpen]=useState(false);return <div className="kn-landing"><SiteHeader contained navigation={<nav className="flex gap-4 text-sm text-muted-foreground" aria-label="Main navigation"><a href="#features">Features</a><a href="#how-it-works">How it works</a></nav>} actions={<> <ThemeToggle/><Button asChild variant="ghost" className="hidden sm:inline-flex"><Link to="/login">Log in</Link></Button><Button asChild className="hidden sm:inline-flex"><Link to="/signup">Get started</Link></Button><Button variant="ghost" size="icon" className="md:hidden" aria-label="Toggle navigation" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</Button></> }>{open&&<nav className="md:hidden border-t border-border p-4 grid gap-3 text-sm" aria-label="Mobile navigation"><Link to="/" onClick={()=>{setOpen(false);window.scrollTo({top:0,behavior:'auto'})}}>Home</Link><a href="#features" onClick={()=>setOpen(false)}>Features</a><a href="#how-it-works" onClick={()=>setOpen(false)}>How it works</a><Link to="/login">Log in</Link><Link to="/signup">Get started</Link></nav>}</SiteHeader><main><section id="home" className="max-w-[80rem] mx-auto px-4 py-8 md:py-12 grid lg:grid-cols-[1.15fr_.85fr] gap-6 lg:gap-6 items-center"><div><span className="inline-flex items-center gap-2 kn-meta border-b border-border pb-2"><BookOpen size={15}/> Built for students</span><h1 className="mt-3 text-[2.75rem] sm:text-[4rem] font-bold tracking-tight leading-[1.08]">Study your notes. <br/>Test what you know.</h1><p className="mt-3 text-lg sm:text-xl leading-relaxed text-muted-foreground">Create practice quizzes from your lecture slides, notes and readings. Review the answers and track your results.</p><div className="flex flex-wrap gap-3 mt-4"><Button asChild><Link to="/signup">Get started <ArrowRight size={17}/></Link></Button><Button asChild variant="outline"><Link to="/login">Log in</Link></Button></div><p className="mt-3 text-sm text-muted-foreground">PDF, Word and PowerPoint files supported.</p><p className="mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground">A functional portfolio demo for educational and demonstration purposes. AI generation and service availability are subject to free-tier limits.</p></div><SampleQuiz/> </section><section id="features" aria-labelledby="features-title" className="scroll-mt-16 border-y border-border bg-card">
  <div className="mx-auto max-w-[80rem] px-4 py-8 md:py-10">
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="kn-meta mb-1 font-medium uppercase text-primary">Features</p><h2 id="features-title" className="text-2xl font-bold tracking-tight">Everything you need to study</h2><p className="mt-1 text-sm text-muted-foreground">Your learning materials, quizzes and progress in one place.</p></div>
      <Button asChild variant="outline" className="self-start sm:self-auto"><Link to="/dashboard">Explore workspace <ArrowRight size={15}/></Link></Button>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {features.map(({icon: Icon,title,description,detail}) => <article key={title} className="flex min-w-0 flex-col rounded-lg border border-border bg-background p-4 transition-colors duration-150 hover:border-primary/50">
        <div className="mb-3 flex size-9 items-center justify-center rounded-md border border-primary/15 bg-accent text-primary"><Icon size={19} aria-hidden="true"/></div>
        <h3 className="text-base font-semibold">{title}</h3><p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
        <p className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">{detail}</p>
      </article>)}
    </div>
  </div>
</section>
<section id="how-it-works" aria-labelledby="workflow-title" className="scroll-mt-16 mx-auto max-w-[80rem] px-4 py-8 md:py-10">
  <div className="mb-4"><p className="kn-meta mb-1 font-medium uppercase text-primary">How it works</p><h2 id="workflow-title" className="text-2xl font-bold tracking-tight">From document to practice in three steps</h2><p className="mt-1 text-sm text-muted-foreground">Start with what you already study. Knovara helps you turn it into a quiz.</p></div>
  <ol className="grid gap-3 md:grid-cols-3">
    {steps.map(({icon: Icon,title,description,preview},i) => <li key={title} className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between"><span className="font-mono text-xs font-semibold text-primary">STEP 0{i+1}</span><Icon size={19} className="text-primary" aria-hidden="true"/></div>
      <h3 className="text-base font-semibold">{title}</h3><p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{description}</p><div className="mt-3 border-t border-border pt-3">{preview}</div>
    </li>)}
  </ol>
  <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-lg border border-border bg-accent p-4 sm:flex-row sm:items-center"><div><h3 className="text-base font-semibold">Ready to create your first quiz?</h3><p className="mt-1 text-sm text-muted-foreground">Choose a study document to get started.</p></div><Button asChild><Link to="/create">Create a quiz <ArrowRight size={15}/></Link></Button></div>
</section></main><footer className="border-t border-border bg-card"><div className="max-w-[80rem] mx-auto p-4 flex flex-wrap justify-between items-center gap-3"><Brand/><div className="max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-right"><p className="font-medium text-foreground">Independent full-stack portfolio project</p><p className="mt-1">For demonstration and educational purposes. Please use sample or non-sensitive study materials.</p></div></div></footer></div>}
