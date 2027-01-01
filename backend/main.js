import express from 'express';
const app=express();
app.use(express.json());
const PORT=3000;
app.post('/api/chat',async (req,res)=>{
    const {message}=req.body;
    const response=await fetch("http:localhost:11434/api/chat",{
        method:"POST",
        headers:{
            'Content-Type':'application/json'
        },
        body:JSON.stringify({
            model:"llama3.2:3b",
            messages:message,
            stream:true
        })
    });
    if(!response.ok) return res.status(404).json({Error:"Internal Error"});
    res.setHeader('Content-Type','text/plain; charset=utf-8');
    res.setHeader('cache-control','no-cache');
    const reader=response.body.getReader();
    const decoder=new TextDecoder();
    let text='';
    while(true){
        const obj=await reader.read();
        if(obj.done) break;
        text+=decoder.decode(obj.value,{stream:true});
        const lines=text.split("\n");
        text=lines.pop();
        for(const line of lines){
            if (line.trim() === '') continue;
            const resolved=JSON.parse(line);
            res.write(resolved.message.content);
            if(resolved.done){
                res.end();
                return;
            }
        }
    }
    text+=decoder.decode();
    if(text.trim()!==''){
        const msg=JSON.parse(text);
        res.write(msg.message.content);
    }
    res.end();
});
app.listen(PORT,()=>{
    console.log(`Server is running on ${PORT}`);
});