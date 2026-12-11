-- Permit exact-object metadata with the same visibility checks as byte downloads.
-- The two restrictive policies still constrain any broader policy on this bucket.
alter policy uce_materials_public_read on storage.objects
  using (bucket_id = 'uce-project-materials'
    and (select storage.allow_any_operation(array[
      'object.get_authenticated', 'object.get_authenticated_info'
    ]))
    and uce_private.is_public_material(name));

alter policy uce_materials_team_read on storage.objects
  using (bucket_id = 'uce-project-materials'
    and (select storage.allow_any_operation(array[
      'object.get_authenticated', 'object.get_authenticated_info'
    ]))
    and uce_private.can_read_material(name));

alter policy uce_materials_anon_read_boundary on storage.objects
  using (bucket_id <> 'uce-project-materials' or (
    (select storage.allow_any_operation(array[
      'object.get_authenticated', 'object.get_authenticated_info'
    ]))
    and uce_private.is_public_material(name)
  ));

alter policy uce_materials_user_read_boundary on storage.objects
  using (bucket_id <> 'uce-project-materials' or (
    (select storage.allow_any_operation(array[
      'object.get_authenticated', 'object.get_authenticated_info'
    ]))
    and (uce_private.is_public_material(name) or uce_private.can_read_material(name))
  ));
