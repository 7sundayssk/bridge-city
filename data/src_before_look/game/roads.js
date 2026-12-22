// Distances are metres along a directed polyline, including partial first/last edges.
export function sample(edge, t, out = {}) {
  const p = edge.pts
  for (let i = 1; i < p.length; i++) {
    const [x,z] = p[i-1], dx = p[i][0]-x, dz = p[i][1]-z
    const d = Math.hypot(dx,dz)
    if (t <= d || i === p.length-1) {
      const f = Math.min(1, Math.max(0,t)/(d || 1))
      out.x = x+dx*f
      out.z = z+dz*f
      out.heading = Math.atan2(dx,-dz)
      return out
    }
    t -= d
  }
  out.x=p[0][0]; out.z=p[0][1]; out.heading=0
  return out
}
export function snap(world,x,z) {
  const n = world.nearestEdge?.(x,z)
  return n?.edge ? sample(n.edge,n.t) : {x,z,heading:0}
}
function slice(line,e,start,end) {
  line.push(sample(e,start))
  let t=0
  for(let i=1;i<e.pts.length-1;i++) {
    const [x,z]=e.pts[i], prev=e.pts[i-1]
    t+=Math.hypot(x-prev[0],z-prev[1])
    if(t>start && t<end) line.push({x,z})
  }
  line.push(sample(e,end))
}
const caches=new WeakMap()
function index(graph) {
  let idx=caches.get(graph)
  if (!idx) {
    const nodes=new Map(), edges=new Map()
    graph.nodes.forEach((n,i)=>nodes.set(n.id??i,n))
    graph.edges.forEach((e,i)=>edges.set(e.id??i,e))
    caches.set(graph,idx={nodes,edges})
  }
  return idx
}
function choices(n,edges) {
  const rev=edges.get(n.edge.rev)
  return rev ? [n,{edge:rev,t:rev.len-n.t}] : [n]
}
// Multi-source A* considers both legal directions on two-way streets.
export function route(world,from,to) {
  const graph=world.graph, start=world.nearestEdge?.(from.x,from.z), end=world.nearestEdge?.(to.x,to.z)
  if(!graph || !start?.edge || !end?.edge) return []
  const {nodes,edges}=index(graph), finish=sample(end.edge,end.t)
  const heap=[], best=new Map(), ends=choices(end,edges)
  let cost=Infinity, last=null, tail=null, direct=null
  function push(id,g,prev,e,t) {
    const p=nodes.get(id)
    if(!p || (best.get(id)?.g??Infinity)<=g) return
    const entry={id,g,f:g+Math.hypot(p.x-finish.x,p.z-finish.z),prev,e,t}
    best.set(id,entry)
    let i=heap.length
    while(i>0 && heap[(i-1)>>1].f>entry.f) {
      heap[i]=heap[(i-1)>>1]; i=(i-1)>>1
    }
    heap[i]=entry
  }
  for(const a of choices(start,edges)) {
    for(const b of ends) if(a.edge===b.edge && b.t>=a.t && b.t-a.t<cost) {
      cost=b.t-a.t; direct=a; tail=b
    }
    push(a.edge.b,a.edge.len-a.t,null,a.edge,a.t)
  }
  while(heap.length) {
    const cur=heap[0], back=heap.pop()
    if(cur.f>=cost) break
    if(heap.length) {
      let i=0,k
      while((k=i*2+1)<heap.length) {
        if(k+1<heap.length && heap[k+1].f<heap[k].f) k++
        if(heap[k].f>=back.f) break
        heap[i]=heap[k]; i=k
      }
      heap[i]=back
    }
    if(best.get(cur.id)!==cur) continue
    for(const b of ends) if(cur.id===b.edge.a && cur.g+b.t<cost) {
      cost=cur.g+b.t; tail=b; last=cur; direct=null
    }
    for(const eid of nodes.get(cur.id).out) {
      const e=edges.get(eid)
      if(e) push(e.b,cur.g+e.len,cur,e,0)
    }
  }
  if(!tail) return []
  const line=[], stack=[]
  for(let n=last;n;n=n.prev) stack.push(n)
  while(stack.length) {
    const n=stack.pop()
    slice(line,n.e,n.t,n.e.len)
  }
  slice(line,tail.edge,direct?.t??0,tail.t)
  return line.filter((p,i)=>!i || Math.hypot(p.x-line[i-1].x,p.z-line[i-1].z)>.01)
}
