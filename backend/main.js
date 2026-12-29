import express from 'express';
const app=express();
app.use(express.json());
const PORT=3000;
app.get('/',(req,res)=>{
    res.send('Hi from the backend');
});
app.post('/api/chat',async(req,res)=>{
    const {messages}=req.body;
    if(!messages){
        return res.status(400).json({error:"Messages are required"});
    }
    const response= await fetch('http://localhost:11434/api/chat',{
        method:"POST",
        headers:{
            "Content-Type":"application/json"        
        },
        body:JSON.stringify({
            model:"llama3.2:3b",
            messages:messages,
            stream:false
        })
    });
    const data= await response.json();
    return res.status(200).json({"reply":data.message.content});
});
app.listen(PORT,()=>{
    console.log(`Server is running on port ${PORT}`);
});