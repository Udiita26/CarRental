const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const hbs = require('express-handlebars');
const Booking = require('./models/booking');
const Car = require('./models/car');

const app = express();
const port = 2146;

mongoose.connect('mongodb://localhost:27017/car-rental', {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => console.log('MongoDB Connected'))
.catch(err => console.error('MongoDB Connection Error:', err));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.engine('hbs', hbs.engine({
  extname: '.hbs',
  defaultLayout: 'main',
  layoutsDir: path.join(__dirname, 'views/layouts'),
  partialsDir: path.join(__dirname, 'views/partials')
}));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// Home page - Show all cars
app.get('/', async (req, res) => {
  try {
    const cars = await Car.find({}).lean();
    res.render('home', { 
      title: 'Car Rental Service',
      cars
    });
  } catch (err) {
    res.status(500).render('error', { error: err.message });
  }
});

app.get('/cars/:id', async (req, res) => {
  try {
    const car = await Car.findById(req.params.id).lean();
    if (!car) {
      return res.status(404).send("Car not found");
    }
    res.render('car-details', { car });
  } catch (error) {
    res.status(500).send("Server error");
  }
});

app.get('/add-car', (req, res) => {
  res.render('add-car', { title: 'Add New Car' });
});

app.get('/edit-car/:id', async (req, res) => {
  try {
    const car = await Car.findById(req.params.id).lean();
    if (!car) return res.status(404).render('error', { error: 'Car not found' });
    res.render('edit-car', { car, title: `Edit ${car.brand} ${car.model}` });
  } catch (err) {
    res.status(500).render('error', { error: err.message });
  }
});

app.get('/api/cars', async (req, res) => {
  try {
    const cars = await Car.find({}).lean();
    res.json(cars);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/cars', async (req, res) => {
  try {
    const { brand, model, year, available, rentPerDay } = req.body;
    if (!brand || !model || !year || !rentPerDay) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const newCar = new Car({
      brand,
      model,
      year,
      rentPerDay: Number(rentPerDay),
      available: available === 'true' || available === true
    });
    await newCar.save();
    return res.status(201).json(newCar);
   
  } catch (err) {
    res.status(400).json({ error: err.message });
  }

});

app.post('/add-car', async (req, res) => {
  try {
    const { brand, model, year, available, rentPerDay } = req.body;
    const newCar = new Car({
      brand,
      model,
      year,
      rentPerDay: Number(rentPerDay),
      available: available === 'on' || available === true
    });
    await newCar.save();
    res.redirect('/');
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/update-car/:id', async (req, res) => {
  try {
    const { brand, model, year, available, rentPerDay } = req.body;
    const updatedCar = await Car.findByIdAndUpdate(
      req.params.id, 
      { 
        brand, 
        model, 
        year,
        rentPerDay: parseFloat(rentPerDay), 
        available: available === 'on' || available === true 
      },
      { new: true }
    ).lean();
    if (!updatedCar) return res.status(404).render('error', { error: 'Car not found' });
    res.redirect('/');
  } catch (err) {
    res.status(400).render('error', { error: err.message });
  }
});

app.put('/api/cars/:id', async (req, res) => {
  try {
    const car = await Car.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
    if (!car) return res.status(404).json({ message: 'Car not found' });
    res.json(car);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/delete-car/:id', async (req, res) => {
  try {
    const deletedCar = await Car.findByIdAndDelete(req.params.id).lean();
    if (!deletedCar) return res.status(404).render('error', { error: 'Car not found' });
    res.redirect('/');
  } catch (err) {
    res.status(500).render('error', { error: err.message });
  }
});

app.delete('/api/cars/:id', async (req, res) => {
  try {
    const deletedCar = await Car.findByIdAndDelete(req.params.id).lean();
    if (!deletedCar) return res.status(404).json({ message: 'Car not found' });
    res.json({ message: 'Car deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/book-car/:carId', async (req, res) => {
  try {
    const car = await Car.findById(req.params.carId).lean();
    if (!car || !car.available) return res.status(404).render('error', { error: 'Car not available' });
    res.render('book-car', { car, title: 'Book Car' });
  } catch (err) {
    res.status(500).render('error', { error: err.message });
  }
});

app.post('/book-car/:carId', async (req, res) => {
  try {
    const { userName, userContact, startDate, endDate } = req.body;
    const car = await Car.findById(req.params.carId);
    if (!car || !car.available) return res.status(404).render('error', { error: 'Car not available' });

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (start > end) {
      return res.status(400).render('error', { error: 'End date must be after start date.' });
    }

    const booking = new Booking({
      userName,
      userContact,
      carId: car._id,
      startDate,
      endDate
    });
    await booking.save();
    await Car.findByIdAndUpdate(car._id, { available: false });

    const dayCount = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    const totalCost = dayCount * car.rentPerDay;

    res.render('booking-success', { 
      title: 'Booking Confirmed', 
      booking: { ...booking.toObject(), totalCost }, 
      car: car.toObject() 
    });
  } catch (err) {
    res.status(400).render('error', { error: err.message });
  }
});

app.get('/bookings', async (req, res) => {
  try {
    const bookings = await Booking.find().populate('carId').lean();
    res.render('bookings', { title: 'All Bookings', bookings });
  } catch (err) {
    res.status(500).render('error', { error: err.message });
  }
});

const initializeData = async () => {
  const count = await Car.countDocuments();
  if (count === 0) {
    const sampleCars = [
      { brand: "Honda", model: "Amaze", year: 2022, available: true, rentPerDay: 1000 },
      { brand: "Honda", model: "Civic", year: 2019, available: false, rentPerDay: 1200 },
      { brand: "Kia", model: "Seltos", year: 2023, available: true, rentPerDay: 1500 },
      { brand: "Mahindra", model: "Thar", year: 2019, available: true, rentPerDay: 2000 },
      { brand: "Kia", model: "Carnival", year: 2024, available: true, rentPerDay: 2500 },
      { brand: "Maruti", model: "Breeza", year: 2021, available: true, rentPerDay: 1100 }
    ];
    try {
      await Car.insertMany(sampleCars);
      console.log('Sample data initialized');
    } catch (err) {
      console.error('Failed to initialize sample data:', err);
    }
  }
};

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
  initializeData();
});

