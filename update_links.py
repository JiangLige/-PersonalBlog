import re

file_path = r'd:\ChangGuiQ\Documents\PersonalBlog\apps\frontend-next\src\app\home\page.tsx'

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

old_section = '''{/* 友链管理 */}
                {blogActive==='myLinks'&&<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">友链管理</span></div><div className="shopify-card-content" style={{padding:'1.5rem 2rem'}}>
                  <div style={{marginBottom:20,padding:'16px',background:'#f9fafb',borderRadius:12}}>
                    <div style={{marginBottom:12,display:'flex',gap:12}}>
                      <input 
                        placeholder="链接名称"
                        value={newLinkName}
                        onChange={(e)=>setNewLinkName(e.target.value)}
                        style={{flex:1,padding:'10px 14px',border:'1px solid #e5e5e5',borderRadius:8,outline:'none'}}
                      />
                      <input 
                        placeholder="链接地址"
                        value={newLinkUrl}
                        onChange={(e)=>setNewLinkUrl(e.target.value)}
                        style={{flex:2,padding:'10px 14px',border:'1px solid #e5e5e5',borderRadius:8,outline:'none'}}
                      />
                    </div>
                    <div style={{display:'flex',gap:12,alignItems:'center'}}>
                      <input 
                        placeholder="描述（可选）"
                        value={newLinkDesc}
                        onChange={(e)=>setNewLinkDesc(e.target.value)}
                        style={{flex:1,padding:'10px 14px',border:'1px solid #e5e5e5',borderRadius:8,outline:'none'}}
                      />
                      <button 
                        onClick={addLink}
                        style={{padding:'10px 24px',background:'#7c3aed',color:'#fff',border:'none',borderRadius:8,fontSize:'0.9rem',cursor:'pointer'}}
                      >
                        添加链接
                      </button>
                    </div>
                  </div>
                  
                  {myLinks.length === 0 ? (
                    <p style={{textAlign:'center',color:'#86868b',fontSize:'0.9rem',padding:'2rem'}}>暂不不友链</p>
                  ) : (
                    myLinks.map(link => (
                      <div key={link.id} style={{padding:'12px 0',borderBottom:'1px solid #f0f0f0',display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                        <div>
                          <div style={{fontWeight:500,fontSize:'0.95rem',marginBottom:4}}>
                            {link.name}
                          </div>
                          <a 
                            href={link.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            style={{fontSize:'0.8rem',color:'#7c3aed',textDecoration:'none'}}
                          >
                            {link.url}
                          </a>
                          {link.description && (
                            <div style={{fontSize:'0.8rem',color:'#86868b',marginTop:4}}>{link.description}</div>
                          )}
                        </div>
                        <button 
                          onClick={()=>deleteLink(link.id)}
                          style={{padding:'6px 12px',border:'1px solid #fee2e2',borderRadius:6,fontSize:'0.8rem',color:'#dc2626',cursor:'pointer'}}
                        >
                          删除
                        </button>
                      </div>
                    ))
                  )}
                </div></div>}'''

new_section = '''{/* 友链管理 */}
                {blogActive==='myLinks'&&<div className="shopify-card"><div className="shopify-card-header"><span className="shopify-card-date">友链管理</span><span style={{fontSize:'0.8rem',color:'#86868b',marginLeft:12}}>共 {myLinks.length} 个</span></div><div className="shopify-card-content" style={{padding:'1.5rem 2rem'}}>
                  <div style={{marginBottom:24,padding:'20px',background:'linear-gradient(135deg, #f9fafb 0%, #f3f4f6 100%)',borderRadius:16}}>
                    <h3 style={{fontSize:'0.95rem',fontWeight:600,marginBottom:16,color:'#1d1d1f'}}>添加新链接</h3>
                    <div style={{marginBottom:12,display:'flex',gap:12}}>
                      <div style={{flex:1}}>
                        <input placeholder="链接名称 *" value={newLinkName} onChange={(e)=>setNewLinkName(e.target.value)} style={{width:'100%',padding:'10px 14px',border:'1px solid #e5e5e5',borderRadius:8,outline:'none',fontSize:'0.9rem'}} />
                      </div>
                      <div style={{flex:2}}>
                        <input placeholder="链接地址 *" value={newLinkUrl} onChange={(e)=>setNewLinkUrl(e.target.value)} style={{width:'100%',padding:'10px 14px',border:'1px solid #e5e5e5',borderRadius:8,outline:'none',fontSize:'0.9rem'}} />
                      </div>
                    </div>
                    <div style={{display:'flex',gap:12,alignItems:'center'}}>
                      <div style={{flex:1}}>
                        <input placeholder="描述（可选）" value={newLinkDesc} onChange={(e)=>setNewLinkDesc(e.target.value)} style={{width:'100%',padding:'10px 14px',border:'1px solid #e5e5e5',borderRadius:8,outline:'none',fontSize:'0.9rem'}} />
                      </div>
                      <button onClick={addLink} disabled={!newLinkName.trim() || !newLinkUrl.trim()} style={{padding:'10px 24px',background:newLinkName.trim() && newLinkUrl.trim() ? '#7c3aed' : '#ccc',color:'#fff',border:'none',borderRadius:8,fontSize:'0.9rem',cursor:newLinkName.trim() && newLinkUrl.trim() ? 'pointer' : 'not-allowed',whiteSpace:'nowrap'}}>+ 添加链接</button>
                    </div>
                  </div>
                  
                  {myLinks.length === 0 ? (
                    <div style={{textAlign:'center',padding:'3rem 0'}}>
                      <div style={{fontSize:'3rem',marginBottom:'1rem'}}>🔗</div>
                      <p style={{color:'#86868b',fontSize:'0.9rem',marginBottom:'0.5rem'}}>暂无友链</p>
                      <p style={{color:'#b0b0b0',fontSize:'0.8rem'}}>上方添加您的第一个友链吧</p>
                    </div>
                  ) : (
                    <div style={{display:'flex',flexDirection:'column',gap:12}}>
                      {myLinks.map(link => (
                        <div key={link.id} style={{padding:'16px',background:'#f9fafb',borderRadius:12,display:'flex',justifyContent:'space-between',alignItems:'flex-start'}}>
                          <div style={{flex:1}}>
                            <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:6}}>
                              <span style={{fontWeight:600,fontSize:'0.95rem',color:'#1d1d1f'}}>{link.name}</span>
                              <span style={{fontSize:'0.7rem',padding:'2px 8px',borderRadius:999,background:link.status===1?'#d1fae5':'#fee2e2',color:link.status===1?'#059669':'#dc2626'}}>{link.status===1?'已上线':'已下线'}</span>
                            </div>
                            <a href={link.url} target="_blank" rel="noopener noreferrer" style={{fontSize:'0.85rem',color:'#7c3aed',textDecoration:'none',display:'block',marginBottom:4}}>↗ {link.url}</a>
                            {link.description && <p style={{fontSize:'0.85rem',color:'#86868b',margin:0,lineHeight:1.5}}>{link.description}</p>}
                          </div>
                          <div style={{display:'flex',gap:8,marginLeft:16}}>
                            <button onClick={()=>{if(confirm('确定删除该链接？')) deleteLink(link.id);}} style={{padding:'6px 12px',border:'1px solid #fee2e2',borderRadius:6,fontSize:'0.8rem',color:'#dc2626',cursor:'pointer',background:'#fff'}}>删除</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div></div>}'''

if old_section in content:
    content = content.replace(old_section, new_section)
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(content)
    print('File updated successfully')
else:
    print('Old section not found')
