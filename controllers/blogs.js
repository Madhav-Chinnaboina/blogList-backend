const Blog = require('../models/blog');
const jwt = require('jsonwebtoken')
const blogsRouter = require('express').Router();
const User = require('../models/user')
const getTokenFrom=req=>{
  const authorization = req.get('authorization');
  if(authorization&&authorization.startsWith('Bearer '))
    return authorization.replace('Bearer ','');
  return null;
}
blogsRouter.get('/',async(req,res)=>{
    const results=await Blog.find({}).populate('user',{username:1,name:1})
      res.json(results);
})
blogsRouter.post('/', async (req, res) => {
  const body = req.body;
  const decodedToken = jwt.verify(getTokenFrom(req),process.env.SECRET);
  if(!decodedToken.id)
    return res.status(401).json({error:'invalid token'})
  if (!body.title || !body.url) {
    return res.status(400).json({ error: 'title or url missing' });
  }
  const user = await User.findById(decodedToken.id)
  if(!user){
    return res.status(400).json({ error: 'UserId missing or not valid' })
  }
  const blog = new Blog({
    title: body.title,
    author: body.author,
    url: body.url,
    likes: body.likes || 0,
    user:user?user._id: undefined
  });
  const savedB = await blog.save();
  if(user){
  user.blogs=user.blogs.concat(savedB._id);
  await user.save()}
  const populatedBlog = await savedB.populate('user',{username:1,name:1})
  res.status(201).json(populatedBlog)
})
 
blogsRouter.delete('/:id', async (req, res) => {
  const decodedToken = jwt.verify(getTokenFrom(req),process.env.SECRET);
  if(!decodedToken.id)
    return res.status(401).json({error:'invalid token'})
  const blog = await Blog.findById(req.params.id);
  if(!blog)
    return res.status(404).json({error:'blog not found'})
  if(blog.user.toString()!==decodedToken.id.toString())
    return res.status(403).json({error:'unauthorized action'})
  await Blog.findByIdAndDelete(req.params.id);
  res.status(204).end();
});
blogsRouter.put('/:id', async (req, res) => {
  const body = req.body;
  const updatedBlog = await Blog.findByIdAndUpdate(
    req.params.id,
    {
      likes: body.likes,
    },
  { new: true }
  );
  res.json(updatedBlog);
});

module.exports = blogsRouter;