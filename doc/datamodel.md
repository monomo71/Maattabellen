# Datamodel voorstel

## Tabellen

### users
- id
- name
- email
- password_hash
- role
- active
- created_at
- updated_at

### api_configs
- id
- name
- base_url
- api_key
- active
- last_sync_at
- created_at
- updated_at

### products
- id
- external_id
- article_number
- model_name
- color
- shaft_width
- category
- brand
- description
- raw_xml_data
- created_at
- updated_at

### product_groups
- id
- model_name
- slug
- title
- created_at
- updated_at

### product_subgroups
- id
- group_id
- shaft_width
- title
- notes
- created_at
- updated_at

### size_matrices
- id
- subgroup_id
- size
- foot_length
- shaft_width_value
- calf_width
- ankle_circumference
- ankle_stretch
- calf_circumference
- calf_stretch
- shaft_height
- notes
- sort_order

### product_media
- id
- product_id
- subgroup_id
- type
- file_url
- caption
- sort_order

### template_settings
- id
- logo_url
- header_text
- footer_text
- png_texts
- pdf_texts
- colors
- typography
- created_at
- updated_at

### generated_assets
- id
- subgroup_id
- type
- file_url
- version
- generated_at
- deleted_at

## Relaties
- Een `product_group` heeft meerdere `product_subgroups`
- Een `product_subgroup` heeft meerdere `size_matrices`
- Een `product` kan gekoppeld zijn aan een `product_group` en/of `product_subgroup`
- Een `product` kan meerdere `product_media` hebben
- Een `product_subgroup` kan meerdere `generated_assets` hebben
