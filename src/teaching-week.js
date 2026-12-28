// A null rule means the expression cannot safely be expanded into dates.
export function weekRule(raw){
  const value=String(raw||'').normalize('NFKC').replace(/\s/g,'').replace(/[～~—－–至]/g,'-')
  if(/^(?:每周|全周|全部周|每星期)$/.test(value))return [{first:1,last:Infinity}]
  const chunks=value.split(/[,，、;；\/]/).filter(Boolean)
  if(!chunks.length)return null
  const common=chunks.length>1&&chunks.slice(0,-1).every(s=>!/[单双周]/.test(s))?value.match(/[单双]/)?.[0]:''
  const rules=[]
  for(const piece of chunks){
    if(/[单双].*[单双]/.test(piece))return null
    const parity=piece.match(/[单双]/)?.[0]||common
    const stripped=piece.replace(/[第周()单双]/g,'')
    if(!stripped&&parity){rules.push({first:1,last:Infinity,parity});continue}
    const range=stripped.match(/^(\d{1,2})(?:-(\d{1,2}))?$/)
    if(!range)return null
    const first=+range[1],last=+(range[2]||range[1])
    if(!first||last<first||last>53)return null
    rules.push({first,last,parity})
  }
  return rules
}
export function matchesWeek(rules,week){
  return rules.some(({first,last,parity})=>week>=first&&week<=last&&(!parity||week%2===(parity==='单'?1:0)))
}
