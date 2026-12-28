package com.snapshop.repository;

import com.snapshop.model.ImportBatch;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ImportBatchRepository extends JpaRepository<ImportBatch, Long> {

	List<ImportBatch> findTop20ByOrderByIdDesc();

	/** The latest import of every search keyword that has one, newest first. */
	@Query("""
			select b from ImportBatch b
			where b.id in (select max(n.id) from ImportBatch n group by n.categoryCode)
			order by b.id desc""")
	List<ImportBatch> findLatestOfEveryKeyword();

	/** The latest import of the search keyword a product type belongs to. */
	@Query("""
			select max(b.id) from ImportBatch b
			where b.categoryCode = (select t.categoryCode from ProductType t where t.id = :productTypeId)""")
	long findLatestIdForType(@Param("productTypeId") long productTypeId);

}
