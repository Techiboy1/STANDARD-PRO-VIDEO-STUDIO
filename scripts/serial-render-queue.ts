type Pending={id:string;work:()=>Promise<void>;resolve:()=>void;reject:(e:unknown)=>void};
export class SerialRenderQueue{
 private active:string|null=null;private pending:Pending[]=[];
 constructor(private readonly capacity=8){}
 get size(){return this.pending.length+(this.active?1:0)}
 position(id:string){if(this.active===id)return 0;const i=this.pending.findIndex(x=>x.id===id);return i<0?-1:i+1}
 enqueue(id:string,work:()=>Promise<void>):Promise<void>{
  if(this.size>=this.capacity||this.active===id||this.pending.some(x=>x.id===id))throw Error('Render queue is full or already contains this job.');
  return new Promise((resolve,reject)=>{this.pending.push({id,work,resolve,reject});void this.pump();});
 }
 cancelQueued(id:string){const i=this.pending.findIndex(x=>x.id===id);if(i<0)return false;const [job]=this.pending.splice(i,1);job.resolve();return true;}
 private async pump(){if(this.active||!this.pending.length)return;const job=this.pending.shift()!;this.active=job.id;try{await job.work();job.resolve()}catch(e){job.reject(e)}finally{this.active=null;void this.pump();}}
}
