package co.edu.uco.canchaya.escenarios.infrastructure.persistence;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

interface TipoCanchaJpa extends JpaRepository<TipoCanchaEntidad, UUID> {

	List<TipoCanchaEntidad> findAllByOrderByCodigoAsc();

	// HU15, política 2
	boolean existsByCodigo(String codigo);

	// HU16, política 6
	boolean existsByCodigoAndIdNot(String codigo, UUID id);

}
