package com.example.moviefinder.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.example.moviefinder.model.moviedetails;
import com.example.moviefinder.repository.MovieRepo;
@Service
public class Movieservice {
	@Autowired
	private  MovieRepo movieRepo;
	public moviedetails addmovie(moviedetails moviedetails ) {
		return movieRepo.save(moviedetails);
	}
	public List<moviedetails> getAllMovies() {
	    return movieRepo.findAll();
	}
	public moviedetails updateMovie(int id, moviedetails movie) {
	    movie.setId(id);
	    return movieRepo.save(movie);
	}
	
	public void deleteMovie(int id) {
	    movieRepo.deleteById(id);
	}
}
