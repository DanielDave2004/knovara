import {useState} from 'react';
import {ArrowRight,CheckCircle2,FileText,RotateCcw,XCircle} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
const questions = [
 {prompt:'Which data structure follows FIFO?',options:['Stack','Queue','Tree','Graph'],correct:1,explanation:'A queue processes items in first-in, first-out order.'},
 {prompt:'Which data structure follows LIFO?',options:['Queue','Graph','Stack','Tree'],correct:2,explanation:'A stack removes the most recently added item first.'},
 {prompt:'Which structure represents hierarchical relationships?',options:['Tree','Queue','Stack','Array'],correct:0,explanation:'A tree organizes nodes in parent-child relationships.'},
 {prompt:'Which search method repeatedly halves a sorted search range?',options:['Linear search','Breadth-first search','Depth-first search','Binary search'],correct:3,explanation:'Binary search halves the remaining sorted search range at each step.'},
 {prompt:'Which structure stores key-value pairs?',options:['Stack','Hash map','Queue','Linked list'],correct:1,explanation:'A hash map associates keys with values for efficient lookup.'},
] as const;
export function SampleQuiz(){
 const [answers,setAnswers]=useState<number[]>([]);
 const [index,setIndex]=useState(0);
 const finished=index===questions.length;
 const q=questions[Math.min(index,questions.length-1)];
 const selected=answers[index];
 const answered=selected!==undefined;
 const score=answers.filter((a,i)=>a===questions[i].correct).length;
 const progress=Math.round(answers.length/questions.length*100);
 const restart=()=>{setAnswers([]);setIndex(0)};
 return <Card className="min-w-0 p-4 sm:p-5">
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-semibold">Try a sample quiz</h2><span className="kn-meta">Interactive demo</span></div>
  <div className="mt-3 flex items-center gap-3 rounded-lg border border-border bg-accent p-3"><FileText size={24} className="shrink-0 text-primary"/><div className="min-w-0"><p className="text-base font-medium">Computer Science Notes.pdf</p><p className="kn-meta">Sample material · No account required</p></div></div>
  <div className="mt-4 flex justify-between kn-meta"><span>{finished?'Quiz completed':`Question ${index+1} of ${questions.length}`}</span><span>{progress}% answered</span></div>
  <div role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width] duration-200 motion-reduce:transition-none" style={{width:`${progress}%`}}/></div>
  {finished?<div className="flex min-h-[19rem] flex-col items-center justify-center gap-3 text-center" aria-live="polite"><CheckCircle2 size={36} className="text-primary"/><h3 className="text-xl font-semibold">Sample quiz complete</h3><p className="text-[3rem] font-semibold leading-none text-primary">{score}/{questions.length}</p><p className="text-sm text-muted-foreground">{Math.round(score/questions.length*100)}% accuracy. Create your own quiz from your study materials.</p><Button onClick={restart} variant="outline"><RotateCcw size={15}/> Try again</Button></div>:<>
  <h3 className="mt-3 min-h-[3rem] text-base font-semibold">{q.prompt}</h3>
  <div className="grid gap-2" role="group" aria-label="Answer choices">{q.options.map((option,i)=>{const correct=answered&&i===q.correct;const wrong=answered&&selected===i&&i!==q.correct;return <button type="button" key={option} disabled={answered} onClick={()=>setAnswers(a=>a.length===index?[...a,i]:a)} className={`flex min-h-10 items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm ${correct?'border-primary bg-primary/10 text-primary':wrong?'border-destructive bg-destructive/10 text-destructive':'border-border'} ${answered?'cursor-default':'cursor-pointer hover:border-primary hover:bg-accent'}`}><span>{option}</span>{correct?<CheckCircle2 size={16} className="shrink-0"/>:wrong?<XCircle size={16} className="shrink-0"/>:null}</button>})}</div>
  <div className="mt-3 min-h-[3.75rem] rounded-md bg-muted/50 p-2.5 text-xs leading-relaxed text-muted-foreground" aria-live="polite">{answered?<><span className={selected===q.correct?'font-semibold text-primary':'font-semibold text-destructive'}>{selected===q.correct?'Correct! ':'Not quite. '}</span>{q.explanation}</>:'Choose an answer to see instant feedback.'}</div>
  <div className="mt-3 flex items-center justify-between gap-2"><Button variant="ghost" onClick={restart}><RotateCcw size={14}/> Restart</Button><Button disabled={!answered} onClick={()=>setIndex(i=>Math.min(i+1,questions.length))}>{index===questions.length-1?'View score':'Next question'}<ArrowRight size={15}/></Button></div>
  </>}
  <p className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">Local sample quiz · No AI requests or saved data</p>
 </Card>
}
