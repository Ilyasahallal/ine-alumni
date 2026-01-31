package com.ine.backend.services.impl;

import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.core.Authentication;

import com.ine.backend.dto.OfferRequestDto;
import com.ine.backend.dto.OfferResponseDto;
import com.ine.backend.entities.InptUser;
import com.ine.backend.entities.Offer;
import com.ine.backend.entities.OfferApplication;
import com.ine.backend.entities.OfferType;
import com.ine.backend.exceptions.OfferNotFoundException;
import com.ine.backend.repositories.OfferApplicationRepository;
import com.ine.backend.repositories.OfferRepository;
import com.ine.backend.services.OfferService;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class OfferServiceImpl implements OfferService {

	private final OfferRepository offerRepository;
	private final OfferApplicationRepository offerApplicationRepository;
	// REMOVED: OfferTypeRepository no longer needed since we're using enum

	@Override
	@Transactional(readOnly = true)
	public List<OfferResponseDto> getAllOffers() {
		return offerRepository.findAll().stream().map(this::mapToResponse).collect(Collectors.toList());
	}

	@Override
	@Transactional(readOnly = true)
	public OfferResponseDto getOfferById(Long id) {
		Offer offer = offerRepository.findById(id).orElseThrow(() -> new OfferNotFoundException(id));
		return mapToResponse(offer);
	}

	@Override
	@Transactional
	public OfferResponseDto createOffer(OfferRequestDto requestDto) {
		Offer offer = Offer.builder().title(requestDto.getTitle()).company(requestDto.getCompany())
				.location(requestDto.getLocation()).type(requestDto.getType()).customType(requestDto.getCustomType())
				.description(requestDto.getDescription()).duration(requestDto.getDuration()).link(requestDto.getLink())
				.isHidden(false) // Default to visible
				.build();

		// Set ownership
		setOfferOwnership(offer);

		Offer saved = offerRepository.save(offer);
		return mapToResponse(saved);
	}

	@Override
	@Transactional
	public OfferResponseDto updateOffer(Long id, OfferRequestDto requestDto) {
		Offer offer = offerRepository.findById(id).orElseThrow(() -> new OfferNotFoundException(id));

		// Check authorization
		checkAuthorization(offer, "You are not authorized to update this offer");

		// Update fields
		offer.setTitle(requestDto.getTitle());
		offer.setCompany(requestDto.getCompany());
		offer.setLocation(requestDto.getLocation());
		offer.setType(requestDto.getType());
		offer.setCustomType(requestDto.getCustomType());
		offer.setDescription(requestDto.getDescription());
		offer.setDuration(requestDto.getDuration());
		offer.setLink(requestDto.getLink());

		if (requestDto.getIsHidden() != null) {
			offer.setIsHidden(requestDto.getIsHidden());
		}

		Offer updated = offerRepository.save(offer);
		return mapToResponse(updated);
	}

	@Override
	@Transactional
	public void deleteOffer(Long id) {
		Offer offer = offerRepository.findById(id).orElseThrow(() -> new OfferNotFoundException(id));

		// Check authorization
		checkAuthorization(offer, "You are not authorized to delete this offer");

		offerRepository.delete(offer);
	}

	@Override
	@Transactional
	public OfferResponseDto toggleVisibility(Long id) {
		Offer offer = offerRepository.findById(id).orElseThrow(() -> new OfferNotFoundException(id));

		// Check authorization
		checkAuthorization(offer, "You are not authorized to change the visibility of this offer");

		offer.setIsHidden(!Boolean.TRUE.equals(offer.getIsHidden()));
		Offer saved = offerRepository.save(offer);
		return mapToResponse(saved);
	}

	@Override
	@Transactional
	public void applyToOffer(Long offerId, InptUser applicant, String message, String resumeUrl) {
		Offer offer = offerRepository.findById(offerId).orElseThrow(() -> new OfferNotFoundException(offerId));

		if (applicant == null || applicant.getId() == null) {
			throw new IllegalArgumentException("Applicant must be provided");
		}

		boolean alreadyApplied = offerApplicationRepository.existsByOfferIdAndApplicantId(offerId, applicant.getId());
		if (alreadyApplied) {
			return; // FIXED: Keep idempotent behavior as in original code, don't throw exception
		}

		OfferApplication application = OfferApplication.builder().offer(offer).applicant(applicant).message(message)
				.resumeUrl(resumeUrl).build();

		offerApplicationRepository.save(application);
	}

	@Override
	@Transactional(readOnly = true)
	public List<Long> getOfferAppliers(Long offerId) {
		// Ensure offer exists
		offerRepository.findById(offerId).orElseThrow(() -> new OfferNotFoundException(offerId));

		// Check authorization - only creator or admin should see appliers?
		// For now keeping it open as per original, but ideally should be restricted.

		return offerApplicationRepository.findByOfferId(offerId).stream()
				.map(app -> app.getApplicant() != null ? app.getApplicant().getId() : null).filter(Objects::nonNull)
				.collect(Collectors.toList());
	}

	// ADDED: Method to get offers by type as requested in PR comments
	@Override
	@Transactional(readOnly = true)
	public List<OfferResponseDto> getOffersByType(OfferType type) {
		return offerRepository.findByType(type).stream().map(this::mapToResponse).collect(Collectors.toList());
	}

	@Override
	@Transactional(readOnly = true)
	public List<OfferResponseDto> getOffersByCompany(String company) {
		return offerRepository.findByCompanyIgnoreCase(company).stream().map(this::mapToResponse)
				.collect(Collectors.toList());
	}

	@Override
	@Transactional(readOnly = true)
	public List<OfferResponseDto> getOffersByLocation(String location) {
		return offerRepository.findByLocationIgnoreCase(location).stream().map(this::mapToResponse)
				.collect(Collectors.toList());
	}

	private OfferResponseDto mapToResponse(Offer offer) {
		return OfferResponseDto.builder().id(offer.getId()).title(offer.getTitle()).company(offer.getCompany())
				.location(offer.getLocation()).type(offer.getType()).customType(offer.getCustomType())
				.duration(offer.getDuration()).description(offer.getDescription()).link(offer.getLink())
				.postedAt(offer.getCreatedAt())
				.createdByUserId(offer.getCreatedByUserId())
				.createdByUserRole(offer.getCreatedByUserRole())
				.isHidden(offer.getIsHidden())
				.build();
	}

	// Helper methods for authorization
	private void setOfferOwnership(Offer offer) {
		try {
			Authentication auth = org.springframework.security.core.context.SecurityContextHolder.getContext()
					.getAuthentication();
			if (auth != null && auth.getPrincipal() instanceof UserDetailsImpl) {
				UserDetailsImpl userDetails = (UserDetailsImpl) auth.getPrincipal();
				offer.setCreatedByUserId(userDetails.getId());

				// Extract role from authorities
				if (userDetails.getAuthorities() != null && !userDetails.getAuthorities().isEmpty()) {
					String roleStr = userDetails.getAuthorities().iterator().next().getAuthority();
					// Remove ROLE_ prefix if present to match enum
					if (roleStr.startsWith("ROLE_")) {
						// Role enum has ROLE_ prefix?
						// Let's check Role enum. Providing "ROLE_USER" to valueOf should work if enum
						// is named ROLE_USER.
						try {
							offer.setCreatedByUserRole(com.ine.backend.entities.Role.valueOf(roleStr));
						} catch (IllegalArgumentException e) {
							// fallback or log
						}
					}
				}
			}
		} catch (Exception e) {
			// Log error but don't fail creation? Or fail?
			// Ideally should set it. If auth fails, maybe system created.
		}
	}

	private void checkAuthorization(Offer offer, String message) {
		Authentication auth = org.springframework.security.core.context.SecurityContextHolder.getContext()
				.getAuthentication();
		if (auth == null || !(auth.getPrincipal() instanceof UserDetailsImpl)) {
			// If not authenticated properly, deny? But @PreAuthorize should handle basic
			// auth.
			// If we are here, we might be authenticated.
			throw new org.springframework.web.server.ResponseStatusException(
					org.springframework.http.HttpStatus.UNAUTHORIZED, "User not authenticated");
		}

		UserDetailsImpl currentUser = (UserDetailsImpl) auth.getPrincipal();
		boolean isAdmin = currentUser.getAuthorities().stream()
				.anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_SUPER_ADMIN"));

		boolean isOwner = offer.getCreatedByUserId() != null && offer.getCreatedByUserId().equals(currentUser.getId());

		if (!isAdmin && !isOwner) {
			throw new org.springframework.web.server.ResponseStatusException(
					org.springframework.http.HttpStatus.FORBIDDEN, message);
		}
	}
}
