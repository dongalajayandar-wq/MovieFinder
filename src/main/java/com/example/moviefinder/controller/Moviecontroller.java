package com.example.moviefinder.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.example.moviefinder.model.moviedetails;
import com.example.moviefinder.service.Movieservice;

@RestController
public class Moviecontroller {

    @Autowired
    private Movieservice movieService;

    @PostMapping("/movies/add")
    public moviedetails addMovie(@RequestBody moviedetails movie) {
        return movieService.addmovie(movie);
    }

    @GetMapping("/movies")
    public List<moviedetails> getAllMovies() {
        return movieService.getAllMovies();
    }
    @PutMapping("/movies/{id}")
    public moviedetails updateMovie(
            @PathVariable int id,
            @RequestBody moviedetails movie) {

        return movieService.updateMovie(id, movie);
    }
    @DeleteMapping("/movies/{id}")
    public String deleteMovie(@PathVariable int id) {
        movieService.deleteMovie(id);
        return "Movie deleted successfully";
    }
}