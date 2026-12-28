package com.example.moviefinder.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.example.moviefinder.model.moviedetails;

public interface MovieRepo extends JpaRepository<moviedetails, Integer> {

}
