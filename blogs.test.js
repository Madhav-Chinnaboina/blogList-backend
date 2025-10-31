const { test, describe, before, beforeEach, after } = require('node:test');
const { expect } = require('expect');
const supertest = require('supertest');
const mongoose = require('mongoose');
const assert = require('assert');
const bcrypt = require('bcrypt');

const app = require('./app');
const api = supertest(app);

const listHelper = require('./utils/list_helpers');
const Blog = require('./models/blog');
const User = require('./models/user');
const { MONGODB_URI } = require('./utils/config');

// ---------------------------------------------------------
// 🔹 DATABASE CONNECTION
// ---------------------------------------------------------
before(async () => {
  await mongoose.connect(MONGODB_URI);
  console.log('✅ Connected to test database');
});

// ---------------------------------------------------------
// 🔹 BLOG TESTS
// ---------------------------------------------------------
describe('Blog API tests', () => {
  let token
  beforeEach(async () => {
    await Blog.deleteMany({});
    await User.deleteMany({});
    const passwordHash = await bcrypt.hash('secret',10);
    const newUser = new User({
      username:'maddy123',
      name:'maddmaxx',
      passwordHash,
    })
    await newUser.save();
    const loginresponse = await api.post('/api/login').send({ username: 'maddy123', password: 'secret' });
    token = loginresponse.body.token;
    const mappedBlogs = listHelper.initialblogs.map((b) => new Blog({ ...b, user: newUser._id }));
  const promiseArray = mappedBlogs.map((b) => b.save());
  await Promise.all(promiseArray);
  });

  test('blogs have id property, not _id', async () => {
    const response = await api.get('/api/blogs');
    const blogs = response.body;
    expect(blogs[0].id).toBeDefined();
    expect(blogs[0]._id).toBeUndefined();
  });

  test('verify the DELETE request', async () => {
    const initialBlogs = await api.get('/api/blogs');
    const blogToDelete = initialBlogs.body[0];

    await api.delete(`/api/blogs/${blogToDelete.id}`).
    set('Authorization',`Bearer ${token}`).
    expect(204);

    const afterDelete = await api.get('/api/blogs');
    expect(afterDelete.body.length).toBe(initialBlogs.body.length - 1);
  });

  test('verify the PUT request updates likes', async () => {
    const initialBlogs = await api.get('/api/blogs');
    const blogToUpdate = initialBlogs.body[0];

    const updatedLikes = { likes: blogToUpdate.likes + 10 };
    const response = await api
      .put(`/api/blogs/${blogToUpdate.id}`)
      .set('Authorization',`Bearer ${token}`)
      .send(updatedLikes)
      .expect(200);

    expect(response.body.likes).toBe(blogToUpdate.likes + 10);
  });

  test('verify the POST request adds a new blog', async () => {
    await api
      .post('/api/blogs')
      .set('Authorization',`Bearer ${token}`)
      .send({
        title: 'Test Blog',
        author: 'Test Author',
        url: 'http://testblog.com',
        likes: 4,
      })
      .expect(201)
      .expect('Content-Type', /application\/json/);

    const response = await api.get('/api/blogs');
    expect(response.body.length).toBe(listHelper.initialblogs.length + 1);
  });

  test('verify default value of likes property is 0', async () => {
    const response = await api
      .post('/api/blogs')
      .set('Authorization',`Bearer ${token}`)
      .send({
        title: 'Test Blog Without Likes',
        author: 'Test Author',
        url: 'http://testblogwithoutlikes.com',
      })
      .expect(201)
      .expect('Content-Type', /application\/json/);

    expect(response.body.likes).toBe(0);
  });

  test('verify missing title or url returns 400', async () => {
    await api
      .post('/api/blogs').set('Authorization',`Bearer ${token}`)
      .send({
        author: 'No Title and URL Author',
        likes: 3,
      })
      .expect(400);
  });

  test('returns the correct number of blogs', async () => {
    const response = await api.get('/api/blogs');
    assert.strictEqual(response.body.length, listHelper.initialblogs.length);
  });
});

// ---------------------------------------------------------
// 🔹 LIST HELPER TESTS
// ---------------------------------------------------------
describe('List helper function tests', () => {
  test('dummy returns one', () => {
    const result = listHelper.dummy([]);
    assert.strictEqual(result, 1);
  });

  describe('total likes', () => {
    test('handles empty list', () => {
      assert.strictEqual(listHelper.totalLikes([]), 0);
    });

    test('when list has only one blog', () => {
      const blogs = [
        {
          _id: '5a422aa71b54a676234d17f8',
          title: 'Go To Statement Considered Harmful',
          author: 'Edsger W. Dijkstra',
          url: 'https://homepages.cwi.nl/~storm/teaching/reader/Dijkstra68.pdf',
          likes: 5,
          __v: 0,
        },
      ];
      assert.strictEqual(listHelper.totalLikes(blogs), 5);
    });

    test('for bigger lists', () => {
      assert.strictEqual(listHelper.totalLikes(listHelper.initialblogs), 36);
    });
  });

  describe('favourite blog', () => {
    const blogs = [
      {
        _id: '5a422a851b54a676234d17f7',
        title: 'React patterns',
        author: 'Michael Chan',
        url: 'https://reactpatterns.com/',
        likes: 7,
        __v: 0,
      },
      {
        _id: '5a422aa71b54a676234d17f8',
        title: 'Go To Statement Considered Harmful',
        author: 'Edsger W. Dijkstra',
        url: 'http://www.u.arizona.edu/~rubinson/copyright_violations/Go_To_Considered_Harmful.html',
        likes: 5,
        __v: 0,
      },
      {
        _id: '5a422b3a1b54a676234d17f9',
        title: 'Canonical string reduction',
        author: 'Edsger W. Dijkstra',
        url: 'http://www.cs.utexas.edu/~EWD/transcriptions/EWD08xx/EWD808.html',
        likes: 12,
        __v: 0,
      },
    ];

    test('most likes', () => {
      const favourite = listHelper.favouriteBlog(blogs);
      assert.deepStrictEqual(favourite, blogs[2]);
    });
  });
});

// ---------------------------------------------------------
// 🔹 USER TESTS
// ---------------------------------------------------------
describe('User API tests', () => {
  beforeEach(async () => {
    await User.deleteMany({});
    const passwordHash = await bcrypt.hash('madhav', 10);
    const user = new User({ username: 'Madhav', name: 'maddy', passwordHash });
    await user.save();
  });

  test('creation succeeds with a fresh username', async () => {
    const usersAtStart = await listHelper.usersAtDb();
    const newUser = { username: 'newuser', name: 'newbie', password: 'newpassword' };

    await api
      .post('/api/users')
      .send(newUser)
      .expect(201)
      .expect('Content-Type', /application\/json/);

    const usersAtEnd = await listHelper.usersAtDb();
    expect(usersAtEnd.length).toBe(usersAtStart.length + 1);
    const usernames = usersAtEnd.map(u => u.username);
    expect(usernames).toContain(newUser.username);
  });

  test('creation fails if username already taken', async () => {
    const usersAtStart = await listHelper.usersAtDb();
    const newUser = { username: 'Madhav', name: 'duplicateuser', password: 'somepassword' };

    await api
      .post('/api/users')
      .send(newUser)
      .expect(400)
      .expect('Content-Type', /application\/json/);

    const usersAtEnd = await listHelper.usersAtDb();
    assert.strictEqual(usersAtEnd.length, usersAtStart.length);
  });
});

// ---------------------------------------------------------
// 🔹 AUTHORIZATION TESTS
// ---------------------------------------------------------
describe('Authorization tests', () => {
  let token;

  beforeEach(async () => {
    await User.deleteMany({});
    const passwordHash = await bcrypt.hash('secret', 10);
    const user = new User({ username: 'root', name: 'madmax', passwordHash });
    await user.save();

    const response = await api
      .post('/api/login')
      .send({ username: 'root', password: 'secret' });

    token = response.body.token;
  });

  test('succeeds with valid token', async () => {
    const newBlog = {
      title: 'Authorized Blog',
      author: 'Auth Tester',
      url: 'http://authblog.com',
      likes: 3,
    };

    const response = await api
      .post('/api/blogs')
      .set('Authorization', `Bearer ${token}`)
      .send(newBlog)
      .expect(201)
      .expect('Content-Type', /application\/json/);

    assert.strictEqual(response.body.title, newBlog.title);

    const blogsAtEnd = await api.get('/api/blogs');
    const titles = blogsAtEnd.body.map(b => b.title);
    expect(titles).toContain(newBlog.title);
  });

  test('fails with 401 when token is missing', async () => {
    const newBlog = {
      title: 'Unauthorized Blog',
      author: 'Auth Tester',
      url: 'http://authblog.com',
      likes: 3,
    };

    await api.post('/api/blogs').send(newBlog).expect(401);

    const blogsAtEnd = await api.get('/api/blogs');
    const titles = blogsAtEnd.body.map(b => b.title);
    expect(titles).not.toContain(newBlog.title);
  });
});

// ---------------------------------------------------------
// 🔹 CLOSE CONNECTION
// ---------------------------------------------------------
after(async () => {
  await mongoose.connection.close();
  console.log('🔴 Test database connection closed');
});
